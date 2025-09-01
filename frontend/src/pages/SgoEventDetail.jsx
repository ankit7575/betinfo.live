// src/components/SgoEventDetail.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { sgoUiGetEventDetail } from "../actions/sgoUiActions";
import "bootstrap/dist/css/bootstrap.min.css";

/* ------------------------- small helpers ------------------------- */

const Badge = ({ children, type = "secondary" }) => (
  <span className={`badge bg-${type} me-1`}>{children}</span>
);

const Field = ({ label, children }) => (
  <div className="col-12 col-md-12 mb-2">
    <div className="small text-muted">{label}</div>
    <div className="fw-semibold">{children || "-"}</div>
  </div>
);

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : "-");
const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-";

const safeTeamName = (t) =>
  t?.names?.medium || t?.names?.long || t?.names?.short || t?.name || t?.teamID || "Unknown";

const parseAmerican = (oddsStr) => {
  if (oddsStr === null || oddsStr === undefined) return null;
  const n = Number(String(oddsStr).replace(/[^\-+\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const americanToDecimal = (am) => {
  if (am === null || am === undefined) return null;
  const n = Number(am);
  if (!Number.isFinite(n) || n === 0) return null;
  if (n > 0) return 1 + n / 100;
  return 1 + 100 / Math.abs(n);
};
const formatAmerican = (am) => {
  if (am === null || am === undefined) return "-";
  const n = Number(am);
  if (!Number.isFinite(n)) return "-";
  return n > 0 ? `+${n}` : `${n}`;
};

/* ---------------- general market table (card) ---------------- */

const lineToMainText = (o) => {
  const odds = o.bookOdds ?? o.fairOdds ?? "-";
  if (o.betTypeID === "sp") {
    const sp = o.bookSpread ?? o.fairSpread;
    return sp ? `${sp} (${odds})` : odds;
  }
  if (o.betTypeID === "ou") {
    const ou = o.bookOverUnder ?? o.fairOverUnder;
    return ou ? `${ou} (${odds})` : odds;
  }
  return odds; // ml or other
};

const MarketTable = ({ marketName, items }) => {
  const sorted = useMemo(() => {
    const order = { home: 1, away: 2, draw: 3, over: 4, under: 5 };
    return [...(items || [])].sort(
      (a, b) => (order[a.sideID] || 99) - (order[b.sideID] || 99)
    );
  }, [items]);

  return (
    <div className="card mb-4 shadow-sm">
      <div className="card-header bg-dark text-white">
        <strong>{marketName}</strong>
      </div>
      <div className="card-body p-0">
        <div className="table-responsive">
          <table className="table table-sm table-striped mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ minWidth: 120 }}>Side</th>
                <th style={{ minWidth: 120 }}>Stat Entity</th>
                <th style={{ minWidth: 140 }}>Period</th>
                <th style={{ minWidth: 180 }}>Main Line</th>
                <th style={{ minWidth: 120 }}>Book Avail</th>
                <th style={{ minWidth: 120 }}>Fair Avail</th>
                <th style={{ minWidth: 120 }}>State</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length ? (
                sorted.map((o) => (
                  <tr key={o.oddID}>
                    <td className="text-uppercase">{o.sideID}</td>
                    <td className="text-uppercase">{o.statEntityID}</td>
                    <td className="text-uppercase">{o.periodID}</td>
                    <td className="fw-semibold">{lineToMainText(o)}</td>
                    <td>{o.bookOddsAvailable ? "Yes" : "No"}</td>
                    <td>{o.fairOddsAvailable ? "Yes" : "No"}</td>
                    <td>
                      {o.started && <Badge type="info">Started</Badge>}
                      {o.ended && <Badge type="secondary">Ended</Badge>}
                      {o.cancelled && <Badge type="danger">Cancelled</Badge>}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-3">
                    No lines in this market.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* -------------------- compact MATCH ODDS table -------------------- */

const MatchOddsCompact = ({ event, socketConnected = false }) => {
  const [stake, setStake] = useState(100);

  const { homeName, awayName, homeRow, awayRow } = useMemo(() => {
    const homeName = safeTeamName(event?.teams?.home);
    const awayName = safeTeamName(event?.teams?.away);

    const markets = Array.isArray(event?.markets) ? event.markets : [];
    let mlItems = [];
    const mkt = markets.find((m) => m.marketName === "Moneyline");
    if (mkt && Array.isArray(mkt.items)) {
      mlItems = mkt.items;
    } else {
      markets.forEach((m) => {
        (m.items || []).forEach((it) => {
          if (it.betTypeID === "ml") mlItems.push(it);
        });
      });
    }

    const homeRow = mlItems.find((x) => x.sideID === "home") || null;
    const awayRow = mlItems.find((x) => x.sideID === "away") || null;

    return { homeName, awayName, homeRow, awayRow };
  }, [event]);

  const rowToBackOdds = (row) => {
    if (!row) return null;
    const am = parseAmerican(row.bookOdds ?? row.fairOdds ?? null);
    return am;
  };

  const profitForBack = (american, stakeVal) => {
    const dec = americanToDecimal(american);
    if (!dec || !stakeVal) return 0;
    return (dec - 1) * stakeVal;
  };

  const rows = [
    { label: awayName, row: awayRow },
    { label: homeName, row: homeRow },
  ];

  return (
    <div className="market-table-compact card mb-4 shadow-sm h-100">
      <div className="market-header-compact card-header d-flex align-items-center">
        <span>
          <strong>Match Odds</strong>
        </span>
        {socketConnected && <span className="live-dot ms-2" />}
        <div className="ms-auto d-flex align-items-center gap-2">
          <span className="small text-muted me-2">Stake</span>
          <input
            type="number"
            min={0}
            className="form-control form-control-sm"
            style={{ width: 110 }}
            value={stake}
            onChange={(e) => setStake(Number(e.target.value || 0))}
          />
        </div>
      </div>

      <div className="card-body p-0">
        <div className="table-responsive">
          <table className="market-table table table-sm mb-0">
            <thead className="table-light">
              <tr>
                <th>Team</th>
                <th>Back</th>
                <th>Lay</th>
                <th>Profit/Loss</th>
              </tr>
            </thead>
            <tbody>
              {rows.some((r) => r.row) ? (
                rows.map(({ label, row }) => {
                  const am = rowToBackOdds(row);
                  const pl = profitForBack(am, stake);
                  return (
                    <tr key={label}>
                      <td>{label}</td>
                      <td className="fw-semibold">{formatAmerican(am)}</td>
                      <td>—</td>
                      <td>
                        {am !== null ? (
                          <>
                            +{pl.toFixed(2)}
                            <span className="text-muted ms-1">(back)</span>
                          </>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="4" className="text-center">
                    No runner data.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-3 py-2 border-top small text-muted">
          * SGO provides sportsbook odds; lay prices aren’t available like on exchanges.
        </div>
      </div>
    </div>
  );
};

/* ============================= MAIN ============================= */

export default function SgoEventDetail({ eventId }) {
  const dispatch = useDispatch();
  const { loading, error, data } = useSelector((s) => s.sgoUiEventDetail || {});

  const [includeOpposingOdds, setIncludeOpposingOdds] = useState(true);
  const [oddIDs, setOddIDs] = useState("");

  useEffect(() => {
    if (!eventId) return;
    dispatch(
      sgoUiGetEventDetail(eventId, {
        includeOpposingOdds,
        ...(oddIDs ? { oddIDs } : {}),
      })
    );
  }, [dispatch, eventId, includeOpposingOdds, oddIDs]);

  const title = useMemo(() => {
    if (!data) return "";
    const home = safeTeamName(data?.teams?.home);
    const away = safeTeamName(data?.teams?.away);
    return `${away} @ ${home}`;
  }, [data]);

  if (!eventId) {
    return <div className="alert alert-warning mb-4">Missing eventId in query string.</div>;
  }
  if (loading) return <div className="text-center my-3">Loading event…</div>;
  if (error) return <div className="alert alert-danger mb-4">Error: {error}</div>;
  if (!data) return <div className="alert alert-secondary mb-4">No data found for this event.</div>;

  const markets = Array.isArray(data.markets) ? data.markets : [];
  const s = data.status || {};
  const socketConnected = !!s.live;

  // Choose which market to show in the right col-6 (Moneyline preferred)
  const moneylineMarket =
    markets.find((m) => m.marketName === "Moneyline") || markets[0] || null;

  // Remaining markets (excluding the one shown on the right)
  const remainingMarkets = markets.filter((m) => m !== moneylineMarket);

  return (
    <div className="container-fluid px-0">
      {/* TOP: Match name + status */}
      <div className="mb-3">
        <h3 className="mb-1">{title}</h3>
        <div className="text-muted mb-2">
          <span className="me-2">{data.sportID}</span>
          <span className="me-2">·</span>
          <span className="me-2">{data.leagueID}</span>
          <span className="me-2">·</span>
          <span className="me-2">
            {fmtDate(s.startsAt)} {fmtTime(s.startsAt)}
          </span>
        </div>
        <div>
          {s.live && <Badge type="success">Live</Badge>}
          {s.finalized && <Badge type="secondary">Finalized</Badge>}
          {s.cancelled && <Badge type="danger">Cancelled</Badge>}
          {s.delayed && <Badge type="warning">Delayed</Badge>}
          {s.displayShort && <Badge>{s.displayShort}</Badge>}
        </div>
      </div>

      {/* CONTROLS (optional) */}
      <div className="card shadow-sm mb-4">
        <div className="card-body d-flex flex-wrap gap-3 align-items-end">
          <div className="form-check form-switch">
            <input
              id="incOppOdds"
              className="form-check-input"
              type="checkbox"
              checked={includeOpposingOdds}
              onChange={(e) => setIncludeOpposingOdds(e.target.checked)}
            />
            <label htmlFor="incOppOdds" className="form-check-label">
              Include Opposing Odds
            </label>
          </div>
          <div className="input-group" style={{ maxWidth: 420 }}>
            <span className="input-group-text">oddIDs</span>
            <input
              type="text"
              className="form-control"
              placeholder="comma-separated oddIDs (optional)"
              value={oddIDs}
              onChange={(e) => setOddIDs(e.target.value)}
            />
          </div>
          <button
            className="btn btn-sm btn-outline-primary ms-auto"
            onClick={() =>
              dispatch(
                sgoUiGetEventDetail(eventId, {
                  includeOpposingOdds,
                  ...(oddIDs ? { oddIDs } : {}),
                })
              )
            }
          >
            Refresh
          </button>
        </div>

        {/* quick meta */}
        <div className="row px-3 pb-3">
          <Field label="Event ID">{data.eventID}</Field>
          <Field label="Type">{data.type}</Field>
          <Field label="Status (long)">{s.displayLong}</Field>
          <Field label="Odds Present">{s.oddsPresent ? "Yes" : "No"}</Field>
          <Field label="Odds Available">{s.oddsAvailable ? "Yes" : "No"}</Field>
        </div>
      </div>

      {/* TWO-COLUMN ZONE */}
      <div className="row">
        <div className="col-12 col-md-12">
          {/* Left: compact match odds table */}
          {/* <MatchOddsCompact event={data} socketConnected={socketConnected} /> */}
        </div>

        <div className="col-12 col-md-12">
          {/* Right: Moneyline market (or first market) */}
          {moneylineMarket ? (
            <MarketTable
              marketName={moneylineMarket.marketName}
              items={moneylineMarket.items || []}
            />
          ) : (
            <div className="card mb-4 shadow-sm">
              <div className="card-body">
                <div className="text-muted">No market data.</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* REMAINING MARKETS (FULL WIDTH) */}
      {remainingMarkets.length ? (
        remainingMarkets.map((mkt) => (
          <MarketTable
            key={mkt.marketName}
            marketName={mkt.marketName}
            items={mkt.items || []}
          />
        ))
      ) : (
        !moneylineMarket && (
          <div className="alert alert-info">No markets/odds found for this event.</div>
        )
      )}
    </div>
  );
}
