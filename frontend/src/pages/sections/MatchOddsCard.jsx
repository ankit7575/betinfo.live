// src/pages/sections/MatchOddsCard.jsx
import React, { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Card, Spinner, Alert } from 'react-bootstrap';

// Provider actions
import {
  providerGeMarketsList,    // /provider/geMarketsList?eventId=&sportId=
  providerGetMarketOdds,    // /provider/GetMarketOdds?market_id=
} from '../../actions/matchAndOddsActions';

const EMPTY = Object.freeze([]);

// Try to infer [home, away] from "Team A vs Team B", "Team A v Team B", "Team A vs. Team B"
const parseTeamsFromEventName = (eventName = '') => {
  const parts = (eventName || '')
    .split(/\s+(?:vs?\.?|v)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 2) return { home: parts[0], away: parts[1] };
  return { home: null, away: null };
};

// Build a selectionId -> name map from legacy match detail (if available)
const buildRunnerMapFromMatch = (match = {}) => {
  const sources = [
    match?.matchRunners,
    match?.runners,
    match?.marketRunners,
  ].filter(Array.isArray);

  const map = new Map();
  for (const arr of sources) {
    arr.forEach((r) => {
      const sid = String(r?.selectionId ?? r?.id ?? '');
      const nm =
        r?.runnerName ||
        r?.selectionName ||
        r?.name ||
        r?.runner ||
        '';
      if (sid && nm) map.set(sid, nm);
    });
  }
  return map;
};

export default function MatchOddsCard({
  eventId,
  sportId = '1',
  title = 'Match Odds',
  preferredNames = ['Match Odds', 'Moneyline', 'Fulltime Result', 'To Win Match'],
}) {
  const dispatch = useDispatch();

  // Provider slices
  const mktsSlice = useSelector(
    (s) => s.providerGetMarketsList || { data: null, loading: false, error: null }
  );
  const oddsSlice = useSelector(
    (s) => s.providerGetMarketOdds || { data: null, loading: false, error: null }
  );

  // Legacy match slice (from getMatchById) to help get team names if provider odds lacks them
  const matchSlice = useSelector((s) => s.match || {});
  const matchDetail = matchSlice?.match || {};
  const eventNameFromMatch = matchDetail?.eventName || '';

  const marketsLoading = !!mktsSlice.loading;
  const marketsError = mktsSlice.error || null;
  const stableMarkets = useMemo(
    () => (Array.isArray(mktsSlice.data) ? mktsSlice.data : EMPTY),
    [mktsSlice.data]
  );

  const oddsLoading = !!oddsSlice.loading;
  const oddsError = oddsSlice.error || null;
  // GetMarketOdds returns an array with one object (market book)
  const marketBook = useMemo(
    () => (Array.isArray(oddsSlice.data) ? oddsSlice.data[0] : null),
    [oddsSlice.data]
  );
  const marketStatus = (marketBook?.status || '').toUpperCase();
  const inPlay = !!marketBook?.inplay;

  // Fetch provider markets for this event & sport
  useEffect(() => {
    if (!eventId) return;
    dispatch(providerGeMarketsList({ eventId: String(eventId), sportId: String(sportId) }));
  }, [dispatch, eventId, sportId]);

  // Choose "Match Odds" (fallback to first)
  const chosenMarketId = useMemo(() => {
    if (!stableMarkets.length) return null;
    const byName = stableMarkets.find((m) =>
      preferredNames.some((p) => (m.marketName || '').toLowerCase() === p.toLowerCase())
    );
    return byName?.marketId || stableMarkets[0]?.marketId || null;
  }, [stableMarkets, preferredNames]);

  // Fetch odds for chosen market
  useEffect(() => {
    if (!chosenMarketId) return;
    dispatch(providerGetMarketOdds({ marketId: String(chosenMarketId) }));
  }, [dispatch, chosenMarketId]);

  // ⚠️ All hooks must be declared before any early returns:
  // Build a selectionId -> display name map from legacy data
  const legacyRunnerMap = useMemo(
    () => buildRunnerMapFromMatch(matchDetail),
    [matchDetail]
  );

  // Guess teams from event name (if needed)
  const { home: homeTeamGuess, away: awayTeamGuess } = useMemo(
    () => parseTeamsFromEventName(eventNameFromMatch),
    [eventNameFromMatch]
  );

  // Now it's safe to early return UI states
  if (marketsError) {
    return <Alert variant="danger" className="mt-3">Markets error: {String(marketsError)}</Alert>;
  }
  if (oddsError) {
    return <Alert variant="danger" className="mt-3">Odds error: {String(oddsError)}</Alert>;
  }
  if (marketsLoading || (!chosenMarketId && !stableMarkets.length)) {
    return (
      <div className="text-center my-3">
        <Spinner animation="border" size="sm" /> Loading markets…
      </div>
    );
  }
  if (!chosenMarketId) return null;

  const runners = marketBook?.runners || [];

  // Build display rows with Back, Lay, Profit (spread = lay - back), and team display name
  const rows = runners.map((r, idx) => {
    const bestBack = r?.ex?.availableToBack?.[0];
    const bestLay  = r?.ex?.availableToLay?.[0];
    const back = Number.isFinite(bestBack?.price) ? Number(bestBack.price) : null;
    const lay  = Number.isFinite(bestLay?.price)  ? Number(bestLay.price)  : null;
    const profit = back != null && lay != null ? (lay - back) : null;

    const selectionId = String(r?.selectionId ?? '');

    // 1) direct from provider (some providers include runnerName/selectionName)
    let displayName =
      r?.runnerName ||
      r?.selectionName ||
      r?.name ||
      null;

    // 2) legacy map from getMatchById (DB) if present
    if (!displayName && selectionId && legacyRunnerMap.size) {
      displayName = legacyRunnerMap.get(selectionId) || null;
    }

    // 3) guess from event name + typical Betfair ordering (0=Home, 1=Draw, 2=Away)
    if (!displayName) {
      if (idx === 0 && homeTeamGuess) displayName = homeTeamGuess;
      else if (idx === 1) displayName = 'Draw';
      else if (idx === 2 && awayTeamGuess) displayName = awayTeamGuess;
    }

    // 4) fallback to selectionId
    if (!displayName) displayName = `Runner ${selectionId || idx + 1}`;

    return {
      selectionId,
      displayName,
      backPrice: back,
      backSize:  Number.isFinite(bestBack?.size) ? Number(bestBack.size) : null,
      layPrice:  lay,
      laySize:   Number.isFinite(bestLay?.size)  ? Number(bestLay.size)  : null,
      profit,
    };
  });

  const noPrices =
    !runners.length ||
    rows.every((row) => row.backPrice == null && row.layPrice == null);

  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(2) : '—');

  return (
    <Card className="mt-3">
      <Card.Header className="d-flex align-items-center gap-2">
        <strong>{title}</strong>
        {marketStatus && (
          <span
            className={`badge ${
              marketStatus === 'OPEN'
                ? 'bg-success'
                : marketStatus === 'SUSPENDED'
                ? 'bg-secondary'
                : 'bg-dark'
            }`}
          >
            {marketStatus}
          </span>
        )}
        {inPlay && <span className="badge bg-danger">In-Play</span>}
        {oddsLoading && (
          <span className="ms-auto">
            <Spinner animation="border" size="sm" />
          </span>
        )}
      </Card.Header>

      <Card.Body className="p-0">
        <div className="table-responsive">
          <table className="table table-sm mb-0">
            <thead className="table-light">
              <tr>
                <th>Team</th>
                <th className="text-end">Back</th>
                <th className="text-end">Lay</th>
                <th className="text-end">Profit</th>
              </tr>
            </thead>
            <tbody>
              {noPrices ? (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-3">
                    No runner prices available{marketStatus ? ` (Market ${marketStatus})` : ''}.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const profitClass =
                    row.profit == null
                      ? 'text-muted'
                      : row.profit > 0
                      ? 'text-success fw-semibold'
                      : row.profit < 0
                      ? 'text-danger'
                      : 'text-muted';
                  return (
                    <tr key={row.selectionId}>
                      <td>{row.displayName}</td>
                      <td className="text-end">
                        {fmt(row.backPrice)}{' '}
                        <small className="text-muted">({fmt(row.backSize)})</small>
                      </td>
                      <td className="text-end">
                        {fmt(row.layPrice)}{' '}
                        <small className="text-muted">({fmt(row.laySize)})</small>
                      </td>
                      <td className={`text-end ${profitClass}`}>
                        {row.profit == null ? '—' : fmt(row.profit)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card.Body>
    </Card>
  );
}
