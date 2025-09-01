import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Spinner } from 'react-bootstrap';

import {
  getMatchById,
  addUserBetfairOdds,
  getUserMatchOddsAndInvestment,
  getBetfairOddsForRunner,
} from '../../actions/matchAndOddsActions';

import 'bootstrap/dist/css/bootstrap.min.css';
import BetfairMarketTable from './BetfairMarketTable';
import './LiveTipsTable.css';
import TipHistoryTable from './TipHistoryTable';
import socket from '../../socket';
import UserTipHistoryTable from './UserTipHistoryTable';

/* ------------------------------- helpers -------------------------------- */

function extract(obj, paths) {
  for (const p of paths) {
    try {
      const val = p.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
      if (val !== undefined) return val;
    } catch (e) { /* ignore */ }
  }
  return undefined;
}

function extractUserOwnOddsFromAction(action) {
  return (
    extract(action, [
      'payload.data.userOwnOdds',
      'payload.userOwnOdds',
      'data.userOwnOdds',
      'userOwnOdds',
    ]) || null
  );
}

function extractRunnersFromAction(action) {
  return (
    extract(action, [
      'payload.data.runners',
      'payload.data.marketData.runners',
      'payload.data.odds.runners',
      'payload.runners',
      'payload.marketData.runners',
      'payload.odds.runners',
      'data.runners',
      'data.marketData.runners',
      'data.odds.runners',
      'runners',
    ]) || []
  );
}

/** Make a deep-ish clone (only for the simple structures we use here) */
function clone(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : obj;
}

/** Turn array|object userOwnOdds into a single viewer block we can mutate */
function getViewerBlock(uoo, viewerUserId) {
  if (!uoo) return { userId: String(viewerUserId), runners: [] };
  if (Array.isArray(uoo)) {
    const found = uoo.find(b => String(b?.userId) === String(viewerUserId));
    return found ? clone(found) : { userId: String(viewerUserId), runners: [] };
  }
  if (uoo.userId && String(uoo.userId) === String(viewerUserId)) return clone(uoo);
  return { userId: String(viewerUserId), runners: [] };
}

/** Merge a tip into a userOwnOdds viewer block (returns a single block object) */
function mergeTipIntoViewerBlock(baseBlock, { selectionId, runnerName, side, odd, amount, timestamp }) {
  const block = clone(baseBlock) || { userId: '', runners: [] };
  const selIdNum = Number(selectionId);
  let runner = (block.runners || []).find(r => Number(r.selectionId) === selIdNum);
  if (!runner) {
    runner = { selectionId: selIdNum, runnerName: runnerName || '-', layingHistory: [] };
    block.runners = [...(block.runners || []), runner];
  }
  const entry = {
    odds: { back: side === 'Back' ? Number(odd) : null, lay: side === 'Lay' ? Number(odd) : null },
    Ammount: { back: side === 'Back' ? Number(amount) : null, lay: side === 'Lay' ? Number(amount) : null },
    Profit: { back: 0, lay: 0 },
    timestamp: timestamp || new Date().toISOString(),
  };
  runner.layingHistory = [...(runner.layingHistory || []), entry];
  return block;
}

/* ----------------------------- main component ---------------------------- */

const LiveTipsTable = ({ eventId }) => {
  const dispatch = useDispatch();

  // Read from both modern and legacy slices
  const matchDetailsState = useSelector((s) => s.matchDetails || {});
  const legacyMatchState  = useSelector((s) => s.match || s.matchodds || {});
  const userOddsState     = useSelector((s) => s.userMatchOddsInvestment || {});

  // Normalize match object
  const match = useMemo(() => {
    const cand =
      matchDetailsState.item ??
      legacyMatchState.item ??
      legacyMatchState.match ??
      legacyMatchState.data ??
      null;
    return cand?.data || cand || null;
  }, [matchDetailsState, legacyMatchState]);

  // Viewer + opening balance (from either slice)
  const userOddsAndInvestment =
    matchDetailsState.userOddsAndInvestment ||
    userOddsState.data ||
    null;

  const evtId    = eventId != null ? String(eventId) : null;
  const viewerId = userOddsAndInvestment?.userId != null
    ? String(userOddsAndInvestment.userId)
    : null;

  const [runnerOdds, setRunnerOdds] = useState([]);
  const [optimisticRows, setOptimisticRows] = useState([]);
  const [userOwnOddsOverride, setUserOwnOddsOverride] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // storage key per match+viewer
  const storageKey = evtId && viewerId ? `uoo:${evtId}:${viewerId}` : null;

  /* 0) Load any persisted history immediately (prevents “empty after refresh”) */
  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) setUserOwnOddsOverride(parsed);
      }
    } catch (e) { /* ignore */ }
  }, [storageKey]);

  /* 1) Get viewer + openingbalance (gives us userId) */
  useEffect(() => {
    if (!evtId) return;
    dispatch(getUserMatchOddsAndInvestment(evtId));
  }, [dispatch, evtId]);

  /* 2) Load snapshot once we know userId — also capture returned userOwnOdds right away */
  useEffect(() => {
    if (!evtId || !viewerId) return;
    dispatch(getMatchById(evtId, viewerId)).then((action) => {
      const fromAction = extract(action, ['payload.data', 'data']);
      const uoo = extractUserOwnOddsFromAction(action);
      if (uoo) setUserOwnOddsOverride(uoo);

      // seed odds if present
      const persistedRunners = extract(fromAction, ['betfairOdds']) || [];
      if (Array.isArray(persistedRunners) && persistedRunners.length > 0) {
        setRunnerOdds(persistedRunners);
      }
    });
  }, [dispatch, evtId, viewerId]);

  /* 3) Start odds stream; seed table ONLY if we got non-empty runners */
  useEffect(() => {
    if (!evtId || !viewerId) return;
    dispatch(getBetfairOddsForRunner(evtId, viewerId)).then((action) => {
      const runners = extractRunnersFromAction(action);
      if (Array.isArray(runners) && runners.length > 0) {
        setRunnerOdds(runners);
      }
    });
  }, [dispatch, evtId, viewerId]);

  /* 4) If backend persisted odds later, use as fallback (only if non-empty) */
  useEffect(() => {
    if (Array.isArray(match?.betfairOdds) && match.betfairOdds.length > 0) {
      setRunnerOdds(match.betfairOdds);
    }
  }, [match?.betfairOdds]);

  /* 5) Persist current user’s tip history anytime it changes (override wins) */
  useEffect(() => {
    if (!storageKey) return;
    const dataToPersist = userOwnOddsOverride || match?.userOwnOdds || null;
    try {
      if (dataToPersist) {
        sessionStorage.setItem(storageKey, JSON.stringify(dataToPersist));
      }
    } catch (e) { /* ignore */ }
  }, [storageKey, userOwnOddsOverride, match?.userOwnOdds]);

  /* OB watcher: when openingbalance changes, nudge the stream (no hard refresh) */
  const openingBalance = userOddsAndInvestment?.openingbalance ?? null;
  useEffect(() => {
    if (!evtId || !viewerId || openingBalance == null) return;

    dispatch(getUserMatchOddsAndInvestment(evtId)); // lightweight
    dispatch(getMatchById(evtId, viewerId)).then((action) => {
      const uoo = extractUserOwnOddsFromAction(action);
      if (uoo) setUserOwnOddsOverride(uoo);
    });

    dispatch(getBetfairOddsForRunner(evtId, viewerId)).then((action) => {
      const runners = extractRunnersFromAction(action);
      if (Array.isArray(runners) && runners.length > 0) {
        setRunnerOdds(runners);
      }
    });

    if (socket?.connected) {
      socket.emit('requestOddsUpdate', { eventId: evtId, userId: viewerId });
    }
  }, [dispatch, evtId, viewerId, openingBalance]);

  /* ---------------------- Optimistic helpers (no refresh) ---------------------- */
  const onPreSubmit = useCallback((action) => {
    const now = Date.now();
    setOptimisticRows((prev) => [
      {
        tempId: action.tempId,
        timestamp: now,
        runnerName: action.runnerName,
        selectionId: action.runner,
        side: action.side,
        odd: action.odd,
        amount: action.amount,
        source: 'optimistic',
      },
      ...prev,
    ]);
  }, []);

  const onPostSubmit = useCallback((action) => {
    if (!action?.tempId) return;
    setOptimisticRows((prev) => prev.filter((r) => r.tempId !== action.tempId));
  }, []);

  const onErrorSubmit = useCallback((action) => {
    if (!action?.tempId) return;
    setOptimisticRows((prev) => prev.filter((r) => r.tempId !== action.tempId));
  }, []);

  /* --------------------- CLICK: submit lock + post-save reread --------------------- */
  const handleOddsClick = async (tipWithRunner) => {
    if (!viewerId || !evtId || submitting) return; // submit lock
    setSubmitting(true);

    const { runner, side, odd, amount, runnerName, tempId } = tipWithRunner;

    const payload = {
      odds: {
        back: side === 'Back' ? Number(odd) : null,
        lay:  side === 'Lay'  ? Number(odd) : null,
      },
      Ammount: {
        back: side === 'Back' ? Number(amount) : null,
        lay:  side === 'Lay'  ? Number(amount) : null,
      },
    };

    try {
      const action = await dispatch(addUserBetfairOdds(viewerId, evtId, String(runner), payload));

      // (A) Try to use server response if it has a proper history
      const respUoo = extractUserOwnOddsFromAction(action);

      // (B) Ensure the clicked tip appears immediately even if server returns empty layingHistory
      const baseBlock = getViewerBlock(respUoo || userOwnOddsOverride || match?.userOwnOdds, viewerId);
      const mergedBlock = mergeTipIntoViewerBlock(baseBlock, {
        selectionId: runner,
        runnerName,
        side,
        odd,
        amount,
        timestamp: new Date().toISOString(),
      });
      setUserOwnOddsOverride(mergedBlock); // single-block override is fine; table accepts object or array

      // (C) Confirmation fetch (ensures UI fully matches DB once server pipelines are done)
      dispatch(getMatchById(evtId, viewerId)).then((a2) => {
        const uoo2 = extractUserOwnOddsFromAction(a2);
        if (uoo2) setUserOwnOddsOverride(uoo2);
      });

      // Recalc stream side (amount/P&L)
      if (socket?.connected) {
        socket.emit('requestOddsUpdate', { eventId: evtId, userId: viewerId });
      }

      onPostSubmit?.({ tempId, runner, side, odd, amount, runnerName });
    } catch (e) {
      onErrorSubmit?.({ tempId, runner, side, odd, amount, runnerName });
      throw e;
    } finally {
      setSubmitting(false);
    }
  };

  /* ----------------------------- derived values ---------------------------- */

  const matchRunners = match?.matchRunners || [];

  // Prefer the latest user-specific override from addUserBetfairOdds (one-user block),
  // else fall back to whatever the match snapshot has (may be many users).
  const userOddsForHistory = userOwnOddsOverride || match?.userOwnOdds;

  // Detect whether the viewer has any real tips (any layingHistory > 0)
  const hasUserTips = useMemo(() => {
    if (!userOddsForHistory) return false;
    const blocks = Array.isArray(userOddsForHistory)
      ? userOddsForHistory
      : [userOddsForHistory];
    const filtered = blocks.filter((b) =>
      b && (viewerId == null || String(b.userId) === String(viewerId))
    );
    for (const b of filtered) {
      const runners = Array.isArray(b?.runners) ? b.runners : [];
      for (const r of runners) {
        if (Array.isArray(r?.layingHistory) && r.layingHistory.length > 0) return true;
      }
    }
    return false;
  }, [userOddsForHistory, viewerId]);

  // pass a numeric opening balance to compute fallback stakes on the client
  const numericOpeningBalance =
    Number(userOddsAndInvestment?.openingbalance ?? match?.openingbalance ?? 0) || 0;

  /* --------------------------------- render -------------------------------- */

  return (
    <div className="live-tips-table-wrap container mt-4">
      <h4 className="live-tips-header-row">Live Tips - {match?.eventName || evtId}</h4>

      {!viewerId ? (
        <div className="text-center my-4">
          <Spinner animation="border" variant="primary" />
        </div>
      ) : (
        <>
          <BetfairMarketTable
            matchData={{
              eventId: evtId,
              market: { runners: runnerOdds },  // we never replace with empty
              matchRunners,
            }}
            handleSubmit={handleOddsClick}
            onPreSubmit={onPreSubmit}
            onPostSubmit={onPostSubmit}
            onErrorSubmit={onErrorSubmit}
            /** Backend P&L snapshot (if the server has computed it) */
            pnl={match?.netProfit ?? []}
            /** Show P&L & hover whenever the user has any tips */
            showPnl={hasUserTips}
            /** Pass user history so the table can compute local P&L while server catches up */
            userTips={userOddsForHistory}
            socket={socket}
            userId={viewerId}
            type="user"
            openingBalance={numericOpeningBalance}
          />

          <TipHistoryTable
            adminBetfairOdds={match?.adminBetfairOdds}
            adminOpeningBalance={match?.openingbalance}
            userOpeningBalance={userOddsAndInvestment?.openingbalance || 0}
            userId={viewerId}
            eventId={evtId}
            socket={socket}
          />

          <UserTipHistoryTable
            userOwnOdds={userOddsForHistory}
            viewerUserId={viewerId}
            optimisticRows={optimisticRows}
          />
        </>
      )}
    </div>
  );
};

export default LiveTipsTable;
