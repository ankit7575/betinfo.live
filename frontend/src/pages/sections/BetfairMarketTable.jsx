import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import './BetfairMarketTable.css';

function coalesce(...vals) {
  for (const v of vals) if (v !== undefined && v !== null) return v;
  return undefined;
}

const round2 = (n) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return Object.is(v, -0) ? 0 : v;
};

const fmtNet = (n) =>
  round2(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function normalizeNet(n) {
  if (!n) return [];
  if (Array.isArray(n)) {
    return n.map((x) => ({
      selection_id: Number(x?.selection_id ?? x?.selectionId ?? 0),
      net: round2(x?.net ?? 0),
      percentage: x?.percentage ?? '',
    }));
  }
  if (typeof n === 'object') {
    return Object.entries(n).map(([sel, v]) => ({
      selection_id: Number(sel),
      net: round2(v?.net ?? 0),
      percentage: v?.percentage ?? '',
    }));
  }
  return [];
}

/** Local fallback stake */
function computeStakeFallback(side, price, openingBalance) {
  const p = Number(price || 0);
  const ob = Math.max(0, Number(openingBalance || 0));
  if (!p || !ob) return 0;
  if (String(side).toLowerCase() === 'back') return Math.floor(ob);
  const denom = Math.max(p - 1, 0.01);
  return Math.floor(ob / denom);
}

/** Liability for a lay bet, given stake & price */
function computeLiability(stake, price) {
  const p = Number(price || 0);
  const s = Number(stake || 0);
  return p > 1 ? Math.round(s * (p - 1) * 100) / 100 : 0; // 2dp
}

/** Merge one book level WITHOUT net (net only comes from props pnl or computed from userTips) */
function mergeTopLevelWithoutNet(prevLevels = [], updLevels = [], fallbackAmount, fallbackPrice) {
  const prevTop = prevLevels?.[0] || {};
  const updTop  = updLevels?.[0]  || {};
  return [{
    price:  coalesce(updTop.price,  prevTop.price,  fallbackPrice, 0),
    size:   coalesce(updTop.size,   prevTop.size,   0),
    amount: (updTop.amount ?? prevTop.amount ?? fallbackAmount ?? 0),
  }];
}

/** Compute net P/L per selection from user's history (runners with layingHistory) */
function computeNetFromUserTips(userTips, selectionIds, openingBalance) {
  if (!userTips || !Array.isArray(selectionIds) || selectionIds.length === 0) return [];
  const blocks = Array.isArray(userTips) ? userTips : [userTips];
  const block = blocks.find(Boolean);
  if (!block) return [];

  const tipsBySel = new Map(); // selId -> entries[]
  (block.runners || []).forEach(r => {
    const sel = Number(r.selectionId);
    const hist = Array.isArray(r.layingHistory) ? r.layingHistory : [];
    tipsBySel.set(sel, hist);
  });

  const netBySel = new Map(selectionIds.map(id => [Number(id), 0]));

  for (const [sel, entries] of tipsBySel.entries()) {
    for (const e of entries) {
      const side = e?.odds?.lay ? 'Lay' : 'Back';
      const p = Number(e?.odds?.lay ?? e?.odds?.back ?? 0);
      const a = Number(e?.Ammount?.lay ?? e?.Ammount?.back ?? 0);
      if (!p || !a) continue;
      selectionIds.forEach((id) => {
        const isChosen = Number(id) === Number(sel);
        let delta = 0;
        if (side === 'Back') {
          delta = isChosen ? a * (p - 1) : -a;
        } else {
          delta = isChosen ? -a * (p - 1) : +a;
        }
        netBySel.set(Number(id), (netBySel.get(Number(id)) || 0) + delta);
      });
    }
  }

  const ob = Math.max(0, Number(openingBalance || 0));
  return selectionIds.map((id) => {
    const raw = Number(netBySel.get(Number(id)) || 0);
    const net = round2(raw);
    const pct = ob > 0 ? (net / ob) * 100 : 0;
    const percentage = ob > 0 ? `${pct.toFixed(2)}%` : '';
    return { selection_id: Number(id), net, percentage };
  });
}

const BetfairMarketTable = ({
  matchData,
  handleSubmit,
  /** backend P&L snapshot (if present) */
  pnl = [],
  /** show/hide P&L column; parent decides if user has tips */
  showPnl = false,
  /** user tips block so we can compute local P/L before server provides pnl */
  userTips = null,
  socket,
  userId,
  type = 'user',
  onPreSubmit,
  onPostSubmit,
  onErrorSubmit,
  openingBalance = 0,
}) => {
  const eventId = useMemo(() => String(matchData?.eventId ?? ''), [matchData?.eventId]);
  const initialRunners = useMemo(
    () => matchData?.betfairOdds || matchData?.market?.runners || [],
    [matchData?.betfairOdds, matchData?.market?.runners]
  );
  const matchRunners = useMemo(() => matchData?.matchRunners || [], [matchData?.matchRunners]);

  const [liveRunners, setLiveRunners]   = useState(Array.isArray(initialRunners) ? initialRunners : []);
  const [socketConnected, setSocketConnected] = useState(!!socket?.connected);
  const [highlightMap, setHighlightMap] = useState({});
  const [hoverKey, setHoverKey] = useState(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    if (Array.isArray(initialRunners) && initialRunners.length > 0) {
      setLiveRunners(initialRunners);
    }
  }, [initialRunners]);

  // Safer name getter (no "Runner NaN" fallbacks)
  const getRunnerName = useCallback(
    (selectionId, fallback) => {
      const found = matchRunners.find(
        (r) => String(r.selectionId ?? r.runnerId) === String(selectionId)
      );
      return found?.runnerName || fallback || `Runner ${String(selectionId)}`;
    },
    [matchRunners]
  );

  const mergeRunner = useCallback((prevRunner = {}, upd = {}) => {
    const merged = {
      selectionId: coalesce(upd.selectionId, prevRunner.selectionId),
      runnerName:  coalesce(upd.runnerName,  prevRunner.runnerName),
      lastPriceTraded: coalesce(upd.lastPriceTraded, prevRunner.lastPriceTraded, 0),
    };
    merged.availableToBack = mergeTopLevelWithoutNet(
      prevRunner.availableToBack,
      upd.availableToBack,
      upd?.Ammount?.back,
      upd?.odds?.back
    );
    merged.availableToLay  = mergeTopLevelWithoutNet(
      prevRunner.availableToLay,
      upd.availableToLay,
      upd?.Ammount?.lay,
      upd?.odds?.lay
    );
    return merged;
  }, []);

  /** Build the top-of-book info for the clicked side.
   *  - For Back: display & send stake.
   *  - For Lay:  display liability, but send stake (amount) in payload.
   */
  const buildTop = (runner, side /* 'Back' | 'Lay' */) => {
    const isBack = side === 'Back';
    const book = isBack ? (runner.availableToBack || []) : (runner.availableToLay || []);
    const top = book[0] || {};
    const price = coalesce(top.price, runner?.odds?.[isBack ? 'back' : 'lay'], 0);

    const rawAmount = (top.amount ?? runner?.Ammount?.[isBack ? 'back' : 'lay'] ?? 0);
    const stake =
      Number(rawAmount) > 0
        ? Number(rawAmount)
        : computeStakeFallback(side, price, openingBalance);

    const liability = isBack ? stake : computeLiability(stake, price);

    // IMPORTANT: keep amount = stake for payload
    return { price: Number(price || 0), size: Number(top.size || 0), amount: stake, stake, liability };
  };

  // Socket hookup
  useEffect(() => {
    if (!socket || !eventId) return;

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    const handleOddsUpdate = (data) => {
      if (!data?.odds?.runners) return;
      if (String(data?.eventId) !== String(eventId)) return;
      if (type === 'user' && data?.userId && String(data.userId) !== String(userId)) return;
      if (!type && data?.userId) return;

      const updated = data.odds.runners;
      if (!Array.isArray(updated) || updated.length === 0) return;

      const marks = {};
      setLiveRunners((prev) =>
        updated.map((upd) => {
          const prevRunner = prev.find((p) => String(p.selectionId) === String(upd.selectionId)) || {};
          const merged = mergeRunner(prevRunner, upd);

          const newBack = coalesce(upd?.availableToBack?.[0]?.price, upd?.odds?.back, null);
          const newLay  = coalesce(upd?.availableToLay?.[0]?.price,  upd?.odds?.lay,  null);
          const oldBack = coalesce(prevRunner?.availableToBack?.[0]?.price, prevRunner?.odds?.back, null);
          const oldLay  = coalesce(prevRunner?.availableToLay?.[0]?.price,  prevRunner?.odds?.lay,  null);

          if (newBack !== oldBack) marks[`${merged.selectionId}-back`] = true;
          if (newLay !== oldLay)  marks[`${merged.selectionId}-lay`]  = true;

          return merged;
        })
      );
      setHighlightMap(marks);

      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightMap({}), 500);
    };

    socket.on('betfair_odds_update', handleOddsUpdate);

    const ping = setInterval(() => {
      if (socket.connected && eventId) {
        socket.emit('requestOddsUpdate', { eventId, userId });
      }
    }, 700);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('betfair_odds_update', handleOddsUpdate);
      clearInterval(ping);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, [socket, eventId, userId, type, mergeRunner]);

  const onCellClick = (runner, side, top) => {
    const action = {
      runner: runner.selectionId,
      side,
      odd: top?.price ?? 0,
      amount: top?.amount ?? 0, // amount is stake (even for Lay)
      runnerName: getRunnerName(runner.selectionId, runner.runnerName),
      tempId: `${runner.selectionId}-${side}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    };
    if (typeof onPreSubmit === 'function') onPreSubmit(action);
    if (typeof handleSubmit === 'function') {
      const maybePromise = handleSubmit(action);
      if (maybePromise?.then) {
        maybePromise
          .then(() => typeof onPostSubmit === 'function' && onPostSubmit(action))
          .catch((e) => typeof onErrorSubmit === 'function' && onErrorSubmit(action, e));
      }
    }
  };

  const selectionIds = useMemo(
    () => (Array.isArray(liveRunners) ? liveRunners.map(r => Number(r.selectionId)) : []),
    [liveRunners]
  );

  // Choose net array: prefer server pnl; else compute from userTips
  const effectiveNetArr = useMemo(() => {
    const server = normalizeNet(pnl);
    if (server.length > 0) return server;
    return computeNetFromUserTips(userTips, selectionIds, openingBalance);
  }, [pnl, userTips, selectionIds, openingBalance]);

  // Build a map for row-level net
  const pnlMap = useMemo(() => {
    const map = new Map();
    for (const item of effectiveNetArr) {
      map.set(Number(item.selection_id), { net: round2(item.net || 0), percentage: item.percentage || '' });
    }
    return map;
  }, [effectiveNetArr]);

  // ✅ Show hover when user has added an investment (openingBalance > 0)
  const showHover = Number(openingBalance) > 0;

  // Hover content (all selections)
  const allNetList = useMemo(() => {
    if (!showHover) return [];
    return [...effectiveNetArr].sort((a, b) => a.selection_id - b.selection_id);
  }, [effectiveNetArr, showHover]);

  const HoverCard = ({ show }) => {
    if (!show || !showHover) return null;
    if (!allNetList.length) return null;
    return (
      <div className="hover-card">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {allNetList.map((item) => {
              const color = item.net > 0 ? '#16a34a' : item.net < 0 ? '#dc2626' : '#111827';
              return (
                <tr key={item.selection_id}>
                  <td style={{ padding: '4px 8px', whiteSpace: 'nowrap' }}>
                    {getRunnerName(item.selection_id)}
                  </td>
                  <td style={{ padding: '4px 8px', textAlign: 'right', color }}>
                    {fmtNet(item.net)} {item.net > 0 ? '▲' : item.net < 0 ? '▼' : ''} {item.percentage}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderRow = (runner) => {
    const runnerName = getRunnerName(runner.selectionId, runner.runnerName);
    const backTop = buildTop(runner, 'Back');
    const layTop  = buildTop(runner, 'Lay');

    const isBackHighlight = !!highlightMap[`${runner.selectionId}-back`];
    const isLayHighlight  = !!highlightMap[`${runner.selectionId}-lay`];

    const eff = pnlMap.get(Number(runner.selectionId)) || null;
    const pnlColor = !showPnl
      ? undefined
      : (eff?.net ?? 0) > 0
        ? '#16a34a'
        : (eff?.net ?? 0) < 0
          ? '#dc2626'
          : undefined;

    return (
      <tr key={runner.selectionId || `${runnerName}`}>
        <td className="runner-name-cell">{runnerName}</td>

        <td
          onMouseEnter={() => setHoverKey(`${runner.selectionId}-Back`)}
          onMouseLeave={() => setHoverKey(null)}
          onClick={() => onCellClick(runner, 'Back', backTop)}
          className={`relative cell-odds cell-back ${isBackHighlight ? 'highlight' : ''}`}
          style={{ position: 'relative' }}
        >
          <HoverCard show={hoverKey === `${runner.selectionId}-Back`} />
          <div className="pending-odds">{backTop.price}</div>
          {/* Back shows stake */}
          <div className="pending-stake">{backTop.amount ?? 0}</div>
        </td>

        <td
          onMouseEnter={() => setHoverKey(`${runner.selectionId}-Lay`)}
          onMouseLeave={() => setHoverKey(null)}
          onClick={() => onCellClick(runner, 'Lay', layTop)}
          className={`relative cell-odds cell-lay ${isLayHighlight ? 'highlight' : ''}`}
          style={{ position: 'relative' }}
        >
          <HoverCard show={hoverKey === `${runner.selectionId}-Lay`} />
          <div className="pending-odds">{layTop.price}</div>
          {/* Lay displays liability, still sends stake on click */}
          <div className="pending-stake">{layTop.liability ?? 0}</div>
        </td>

        <td className="gap-2 text-center" style={{ color: pnlColor }}>
          {showPnl ? (
            <>
              <span className="text-base">
                {fmtNet(eff?.net ?? 0)} {(eff?.net ?? 0) > 0 ? '▲' : (eff?.net ?? 0) < 0 ? '▼' : ''}
              </span>
              <span className="ml-2 text-base">{eff?.percentage || ''}</span>
            </>
          ) : (
            <span className="text-base text-muted">—</span>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="market-table-compact">
      <div className="market-header-compact">
        <span>Match Odds</span>
        {socketConnected && <span className="live-dot" />}
      </div>

      <table className="market-table">
        <thead>
          <tr>
            <th>Team</th>
            <th>Back</th>
            <th>Lay</th>
            <th>Profit/Loss</th>
          </tr>
        </thead>
        <tbody>
          {Array.isArray(liveRunners) && liveRunners.length > 0 ? (
            liveRunners.map(renderRow)
          ) : (
            <tr>
              <td colSpan="4" className="text-center">No runner data.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default BetfairMarketTable;
