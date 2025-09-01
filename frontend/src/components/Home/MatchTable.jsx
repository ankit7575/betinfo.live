// src/components/MatchTable.jsx
import React, { useMemo } from 'react';

const card = {
  background: '#fff',
  border: '1px solid #eee',
  borderRadius: 10,
  padding: 12,
};

const table = {
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
};

const th = {
  textAlign: 'left',
  fontWeight: 600,
  fontSize: 13,
  color: '#666',
  padding: '10px 8px',
  borderBottom: '1px solid #eee',
  position: 'sticky',
  top: 0,
  background: '#fafafa',
};

const td = {
  padding: '12px 8px',
  borderBottom: '1px solid #f3f3f3',
  fontSize: 14,
};

const muted = { color: '#767676' };

function formatDate(iso) {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    // show local time
    return d.toLocaleString();
  } catch {
    return iso;
  }
}

export default function MatchTable({ loading, error, matches = [], count, sportMap }) {
  const hasData = (matches || []).length > 0;

  const rows = useMemo(
    () =>
      (matches || []).map((m) => ({
        id: m.eventId,
        name: m.eventName,
        sport: sportMap?.get?.(String(m.sportId)) || m.sportName || m.sportId,
        comp: m.competitionName || m.competitionId,
        start: formatDate(m.openDate),
        markets: m.marketCount ?? (m.markets?.length || 0),
        tz: m.timezone || '',
      })),
    [matches, sportMap]
  );

  return (
    <div style={card}>
      <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
        <div style={{ fontWeight: 600 }}>
          Matches {typeof count === 'number' ? `(${count})` : hasData ? `(${rows.length})` : ''}
        </div>
        {loading && <div style={muted}>Loading matches…</div>}
      </div>

      {error && <div style={{ color: '#b00020', marginBottom: 8 }}>⚠️ {error}</div>}

      {!loading && !hasData && !error && (
        <div style={{ padding: '12px 4px', color: '#555' }}>No matches found.</div>
      )}

      {hasData && (
        <div style={{ maxHeight: 520, overflow: 'auto' }}>
          <table style={table}>
            <thead>
              <tr>
                <th style={th}>Match</th>
                <th style={th}>Sport</th>
                <th style={th}>Competition</th>
                <th style={th}>Start (Local)</th>
                <th style={th}>Markets</th>
                <th style={th}>TZ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td style={td}>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={muted}>{r.id}</div>
                  </td>
                  <td style={td}>{r.sport}</td>
                  <td style={td}>{r.comp}</td>
                  <td style={td}>{r.start}</td>
                  <td style={td}>{r.markets}</td>
                  <td style={td}>{r.tz || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
