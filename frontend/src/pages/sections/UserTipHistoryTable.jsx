import React, { useMemo } from 'react';
import { Table } from 'react-bootstrap';
import './TipHistoryTable.css';

const fmtDateTime = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return '';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const round2 = (n) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  return Object.is(v, -0) ? 0 : v;
};
const fmtNum2 = (n) =>
  round2(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function toMs(tsLike) {
  if (tsLike == null) return 0;
  return typeof tsLike === 'number' ? tsLike : Date.parse(tsLike) || 0;
}

/* --------------------- build rows from server payload --------------------- */
function makeRowsFromServer(userOwnOdds, viewerUserId) {
  const rows = [];

  const blocks = Array.isArray(userOwnOdds)
    ? (viewerUserId ? userOwnOdds.filter((b) => String(b.userId) === String(viewerUserId)) : userOwnOdds)
    : [userOwnOdds];

  blocks.filter(Boolean).forEach((block) => {
    const runners = Array.isArray(block?.runners) ? block.runners : [];
    runners.forEach((tip) => {
      const { runnerName = '-', layingHistory = [], selectionId } = tip || {};
      layingHistory.forEach((entry, i) => {
        const side = entry?.odds?.lay ? 'Lay' : 'Back';
        const tsRaw = entry?.timestamp;
        const timeMs = toMs(tsRaw) || 0;
        const clientTipId = entry?.clientTipId || null;
        rows.push({
          key: `srv-${block.userId}-${selectionId}-${tsRaw ?? i}-${side}-${clientTipId ?? 'noid'}`,
          src: 'server',
          selectionId: Number(selectionId),
          clientTipId,
          ts: tsRaw,
          timeMs,
          second: Math.floor(timeMs / 1000),
          datetime: fmtDateTime(tsRaw),
          runnerName,
          side,
          rate: Number(entry?.odds?.lay ?? entry?.odds?.back ?? 0),
          amount: Number(entry?.Ammount?.lay ?? entry?.Ammount?.back ?? 0),
        });
      });
    });
  });

  return rows;
}

/* -------------------------------- component ------------------------------- */
const UserTipHistoryTable = ({ userOwnOdds = [], optimisticRows = [], viewerUserId = null }) => {
  const rows = useMemo(() => {
    const srv = makeRowsFromServer(userOwnOdds, viewerUserId);

    const opt = (Array.isArray(optimisticRows) ? optimisticRows : []).map((r) => {
      const timeMs = toMs(r.timestamp) || Date.now();
      const second = Math.floor(timeMs / 1000);
      return {
        key: `opt-${r.tempId || r.clientTipId || `${second}-${r.side}`}`,
        src: 'optimistic',
        selectionId: r.selectionId != null ? Number(r.selectionId) : null,
        clientTipId: r.clientTipId || null,
        ts: r.timestamp,
        timeMs,
        second,
        datetime: fmtDateTime(r.timestamp || timeMs),
        runnerName: r.runnerName,
        side: r.side,
        rate: Number(r.odd),
        amount: Number(r.amount),
      };
    });

    // SERVER FIRST so it wins ties against optimistic rows
    const all = [...srv, ...opt];

    // de-dupe:
    // - prefer clientTipId when present
    // - else key by selectionId|side|rate|amount and collapse if within ±2 seconds
    const secsTol = 2;
    const byId = new Set();
    const bySig = new Map(); // key -> keptRow (for time comparison)
    const uniq = [];

    for (const r of all) {
      if (r.clientTipId) {
        const k = `id:${r.clientTipId}`;
        if (byId.has(k)) continue;
        byId.add(k);
        uniq.push(r);
        continue;
      }

      const idPart = r.selectionId != null ? r.selectionId : r.runnerName;
      const sig = `sig:${idPart}|${r.side}|${r.rate}|${r.amount}`;

      const prev = bySig.get(sig);
      if (!prev) {
        bySig.set(sig, r);
        uniq.push(r);
        continue;
      }

      // same signature; if timestamps are within tolerance, treat as duplicate
      if (Math.abs((r.second || 0) - (prev.second || 0)) <= secsTol) {
        // keep the one that came first in 'all' (server first), drop this one
        continue;
      }

      // far apart in time -> keep as a separate, legitimate tip
      bySig.set(sig, r);
      uniq.push(r);
    }

    // newest first
    return uniq.sort((a, b) => (b.timeMs || 0) - (a.timeMs || 0));
  }, [userOwnOdds, optimisticRows, viewerUserId]);

  return (
    <div className="card shadow-sm mb-4">
      <div className="card-body">
        <h2 className="fw-bold">User Tips History</h2>
        <div style={{ maxHeight: 400, overflowY: 'auto' }}>
          <Table bordered hover responsive className="table-striped align-middle shadow-sm">
            <thead className="table-dark">
              <tr>
                <th>#</th>
                <th>Date &amp; Time</th>
                <th>Runner</th>
                <th>Side</th>
                <th>Rate</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center">No Tips history available.</td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.key}>
                    <td>{idx + 1}</td>
                    <td>{row.datetime}</td>
                    <td>{row.runnerName}</td>
                    <td>{row.side}</td>
                    <td>{fmtNum2(row.rate)}</td>
                    <td>{fmtNum2(row.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </div>
    </div>
  );
};

export default UserTipHistoryTable;
