// src/components/SportFilterBar.jsx
import React from 'react';

const bar = {
  display: 'flex',
  gap: 8,
  overflowX: 'auto',
  padding: '8px 0',
  marginBottom: 16,
};

const pill = {
  whiteSpace: 'nowrap',
  padding: '8px 12px',
  borderRadius: 999,
  border: '1px solid #ddd',
  background: '#fff',
  cursor: 'pointer',
  fontSize: 14,
};

const pillActive = {
  ...pill,
  background: '#0d6efd',
  borderColor: '#0d6efd',
  color: '#fff',
};

const err = {
  color: '#b00020',
  marginTop: 8,
};

export default function SportFilterBar({ loading, error, sports = [], selectedSport, onSelectSport }) {
  return (
    <div>
      <div style={bar}>
        <button
          style={!selectedSport ? pillActive : pill}
          onClick={() => onSelectSport(null)}
          disabled={loading}
        >
          All
        </button>

        {loading && <span style={{ padding: '8px 12px' }}>Loading sports…</span>}

        {!loading &&
          sports?.map((s) => {
            const isActive = String(selectedSport) === String(s.sportId);
            return (
              <button
                key={s.sportId}
                style={isActive ? pillActive : pill}
                onClick={() => onSelectSport(String(s.sportId))}
              >
                {s.sportName || `Sport ${s.sportId}`}
              </button>
            );
          })}
      </div>

      {error && <div style={err}>⚠️ {error}</div>}
    </div>
  );
}
