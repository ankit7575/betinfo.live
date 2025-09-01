// src/pages/home/GenericMatchTable.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

// Actions (kept legacy names; ensure this file exports listAllLiveMatches)
import {
  listMatches,
  getSportMatches,
  listAllLiveMatches,
} from '../../actions/matchAndOddsActions';

import 'bootstrap/dist/css/bootstrap.min.css';
import '../../components/Home/TipTable.css';

const EMPTY = Object.freeze([]);

// Use Cricket by default if a sport view is explicitly requested without id
const DEFAULT_CRICKET_ID = '4';

// Map sportId -> sportName (fallbacks)
const SPORT_NAMES = {
  '1': 'Soccer',
  '2': 'Tennis',
  '3': 'Golf',
  '4': 'Cricket',
  '5': 'Rugby Union',
  '1477': 'Rugby League',
  '6': 'Boxing',
  '7': 'Horse Racing',
  '8': 'Motor Sport',
  '10': 'Special Bets',
  '998917': 'Volleyball',
  '11': 'Cycling',
  '2152880': 'Gaelic Games',
  '6422': 'Snooker',
  '6423': 'American Football',
  '7511': 'Baseball',
  '451485': 'Winter Sports',
  '7522': 'Basketball',
  '7524': 'Ice Hockey',
  '61420': 'Australian Rules',
  '468328': 'Handball',
  '3503': 'Darts',
  '26420387': 'Mixed Martial Arts',
  '4339': 'Greyhound Racing',
  '2378961': 'Politics',
};

// ===== NEW: build inverse name->id map so we can derive sportId from "sport" string
const normalize = (str) =>
  (str || '').toString().toLowerCase().replace(/[\s-]+/g, ' ').trim();

const SPORT_IDS_BY_NAME = Object.freeze(
  Object.entries(SPORT_NAMES).reduce((acc, [id, name]) => {
    acc[normalize(name)] = id;
    return acc;
  }, {})
);

// Accepts [] or common wrapped shapes
const rowsFrom = (p) => {
  if (!p) return EMPTY;
  if (Array.isArray(p)) return p;
  if (Array.isArray(p?.data)) return p.data;
  if (Array.isArray(p?.rows)) return p.rows;
  // extra common keys
  if (Array.isArray(p?.events)) return p.events;
  if (Array.isArray(p?.matches)) return p.matches;
  if (Array.isArray(p?.items)) return p.items;
  if (Array.isArray(p?.list)) return p.list;
  return EMPTY;
};

// Robust date parser (ISO string or epoch number/string)
const parseDate = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') {
    const d = new Date(v);
    return isNaN(d) ? null : d;
  }
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{10}$/.test(s)) {
    const d = new Date(Number(s) * 1000);
    return isNaN(d) ? null : d;
  }
  if (/^\d{13}$/.test(s)) {
    const d = new Date(Number(s));
    return isNaN(d) ? null : d;
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
};

// Try to extract sportId from many possible shapes
const getRowSportId = (m) => {
  return String(
    m?.sportId ??
      m?.sport?.id ??
      m?.eventTypeId ??
      m?.eventType?.id ??
      m?.event?.eventTypeId ??
      m?.event?.eventType?.id ??
      m?.competition?.sportId ??
      m?.providerSportId ??
      ''
  );
};

// ===== NEW: derive sportId from the row even if only "sport" string exists
const sportIdFromRow = (row) => {
  const fromId = getRowSportId(row);
  if (fromId) return fromId;
  const nm = normalize(row?.sport);
  if (nm && SPORT_IDS_BY_NAME[nm]) return SPORT_IDS_BY_NAME[nm];
  return '';
};

// Dedupe by eventId / event_id / nested id
const dedupeByEvent = (rows) => {
  const seen = new Set();
  const out = [];
  for (const m of rows || EMPTY) {
    const eid =
      m?.eventId ??
      m?.event_id ??
      m?.event?.id ??
      m?.id ??
      m?._id ??
      `${m?.competitionId || ''}-${m?.openDate || ''}-${m?.eventName || m?.name || ''}`;
    const key = String(eid);
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(m);
    }
  }
  return out;
};

// Human teams label
const getTeamsText = (m) =>
  m?.teams ||
  m?.eventName ||
  (m?.matchRunners || m?.runners || [])
    .map((r) => r?.runnerName || r?.name)
    .filter(Boolean)
    .join(' vs ') ||
  m?.name ||
  '—';

// ===== FILTER: Hide labels that are set-based like "Set 01", "Set 02", "Set Winner", etc.
const isSetHeader = (text) => {
  const t = normalize(text);
  // starts with "set" word (then space, dash, etc.) — catches "Set 1", "Set 01", "Set 2 Winner", ...
  return /^set\b/.test(t);
};

// Formatters
const fmtDate = (isoOrStr) => {
  if (typeof isoOrStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoOrStr)) return isoOrStr;
  try {
    const d = parseDate(isoOrStr);
    return d ? d.toLocaleDateString() : '—';
  } catch {
    return '—';
  }
};
const fmtTime = (isoOrStr) => {
  if (typeof isoOrStr === 'string' && /^\d{2}:\d{2}$/.test(isoOrStr)) return isoOrStr;
  try {
    const d = parseDate(isoOrStr);
    return d
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '—';
  } catch {
    return '—';
  }
};

// Default market picker with robust fallbacks
const pickDefaultMarketId = (markets = []) => {
  const list = Array.isArray(markets)
    ? markets
    : Array.isArray(markets?.rows)
    ? markets.rows
    : EMPTY;

  const preferred = [
    'Match Odds',
    'Moneyline',
    'Winner',
    'Match Winner',
    'Fulltime Result',
    'To Win Match',
  ];

  const byName = list.find((m) => {
    const nm = (m?.marketName || m?.name || '').toLowerCase();
    return preferred.some((p) => nm === p.toLowerCase());
  });

  const id =
    byName?.marketId ??
    byName?.market_id ??
    list[0]?.marketId ??
    list[0]?.market_id ??
    '';

  return id ? String(id) : '';
};

/* ------------------------------- Loader CSS -------------------------------- */

const SHIMMER_STYLE_ID = 'match-table-shimmer-styles';
const SHIMMER_CSS = `
@keyframes shimmerSlide {
  0% { transform: translateX(-100%); }
  60%,100% { transform: translateX(100%); }
}
.skel {
  position: relative;
  overflow: hidden;
  background: var(--skel-bg, rgba(255,255,255,0.08));
  border-radius: 10px;
}
.skel-line { height: 12px; margin: 8px 0; border-radius: 8px; }
.skel-chip { height: 22px; width: 80px; border-radius: 999px; }
.skel-badge { height: 22px; width: 70px; border-radius: 6px; }
.skel-btn { height: 36px; border-radius: 8px; }

.skel::after {
  content: "";
  position: absolute; inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg,
    transparent,
    rgba(255,255,255,0.18),
    transparent
  );
  animation: shimmerSlide 1.5s infinite ease-in-out;
}
@media (prefers-color-scheme: light) {
  .skel { background: rgba(0,0,0,0.06); }
  .skel::after { background: linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent); }
}
.loader-head {
  display:flex; align-items:center; justify-content:space-between;
  gap: 12px; margin-bottom: 12px;
}
.loader-title { height: 26px; width: 180px; border-radius: 8px; }
.progress-thin {
  position: relative; height: 3px; overflow: hidden; border-radius: 999px;
  background: rgba(255,255,255,0.12);
  margin: 6px 0 18px;
}
.progress-thin::after {
  content: ""; position: absolute; top:0; bottom:0;
  width: 35%; border-radius: 999px;
  background: linear-gradient(90deg, rgba(255,255,255,0.2), rgba(255,255,255,0.5), rgba(255,255,255,0.2));
  animation: shimmerSlide 1.2s infinite ease-in-out;
}

.card-skel {
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 16px;
  padding: 16px;
  backdrop-filter: blur(6px);
  background: rgba(255,255,255,0.03);
  box-shadow: 0 8px 24px rgba(0,0,0,0.15);
}
.card-skel .row1 { display:flex; align-items:center; justify-content:space-between; gap: 12px; margin-bottom: 8px; }
.card-skel .row2 { display:flex; align-items:center; gap: 8px; color: #6c757d; margin-bottom: 14px; }
.card-skel .row3 { margin-bottom: 14px; }
.card-skel .row4 {}
.table-skel thead th {
  background: rgba(0,0,0,0.35) !important;
  color: #e9ecef; font-weight: 600;
}
.table-skel tbody td { vertical-align: middle; }
.rounded-12 { border-radius: 12px; }
`;

// Inject shimmer CSS once
function useEnsureShimmerCSS() {
  useEffect(() => {
    if (document.getElementById(SHIMMER_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = SHIMMER_STYLE_ID;
    style.innerHTML = SHIMMER_CSS;
    document.head.appendChild(style);
  }, []);
}

/* --------------------------- Status helpers -------------------------------- */

// Map server status (or provider terms) to 'live' | 'upcoming' | 'ended'
const wireStatus = (m, now, startOfToday) => {
  const s = String(m?.status || '').toLowerCase();
  if (s.includes('ended') || s.includes('close')) return 'ended';
  if (s.includes('progress') || s === 'live') return 'live';
  if (s.includes('upcoming')) return 'upcoming';

  // Fallback by time
  const d = parseDate(m?.openDate);
  if (!d) return 'upcoming';
  if (d < startOfToday) return 'ended';
  if (d <= now) return 'live';
  return 'upcoming';
};

const StatusBadge = ({ status }) => {
  if (status === 'live') return <span className="badge bg-success">Live</span>;
  if (status === 'ended') return <span className="badge bg-secondary">Ended</span>;
  return <span className="badge bg-warning text-dark">Upcoming</span>;
};

/* ------------------------------- Component --------------------------------- */

export default function GenericMatchTable({ sportId = null, competitionId = null }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  useEnsureShimmerCSS();

  const isAllSportsMode = !sportId; // default to "All Sports • Live Now" when no sportId
  const effectiveSportId = String(sportId ?? DEFAULT_CRICKET_ID);

  // ---- Redux slice ----
  const slice = useSelector((s) => s.match || s.matchodds || {});
  const {
    loadingMatches = false,
    loadingSportMatches = false,
    matches: matchesRaw = EMPTY,
    sportMatches: sportRaw = EMPTY,
    loadingAllLiveMatches = false,
    allLiveMatches: allLiveRaw = EMPTY,
    error: matchError = null,
  } = slice;

  // Normalize payloads
  const allMatches = rowsFrom(matchesRaw);
  const sportMatches = rowsFrom(sportRaw);
  const allLiveRows = rowsFrom(allLiveRaw);

  // ---- Local state ----
  const [searchTerm, setSearchTerm] = useState('');

  // Cache last good rows per sport to avoid flicker/stale-show
  const goodCacheRef = useRef(new Map()); // sportId -> rows[]

  // Clear search when sport (mode) changes
  useEffect(() => {
    setSearchTerm('');
  }, [isAllSportsMode, effectiveSportId]);

  // ---- Fetch on mount / when mode changes ----
  useEffect(() => {
    if (isAllSportsMode) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      dispatch(listAllLiveMatches({ tz, selected: 'true' }));
    } else {
      if (effectiveSportId) {
        dispatch(getSportMatches(effectiveSportId));
      } else {
        dispatch(listMatches());
      }
    }
  }, [dispatch, isAllSportsMode, effectiveSportId]);

  // If sport fetch came back empty, proactively fetch all-matches as a fallback
  useEffect(() => {
    if (!isAllSportsMode) {
      const noSportRows = !Array.isArray(sportMatches) || sportMatches.length === 0;
      if (effectiveSportId && !loadingSportMatches && noSportRows) {
        dispatch(listMatches());
      }
    }
  }, [dispatch, isAllSportsMode, effectiveSportId, loadingSportMatches, sportMatches]);

  // Compute best rows to show for this sportId (sport view only)
  const sportRows = useMemo(() => {
    if (isAllSportsMode) return EMPTY;

    const rawSportRows = Array.isArray(sportMatches) ? sportMatches : EMPTY;
    if (rawSportRows.length) {
      const clean = dedupeByEvent(rawSportRows);
      if (clean.length) {
        goodCacheRef.current.set(effectiveSportId, clean);
        return clean;
      }
    }

    const fromAll = dedupeByEvent(
      (allMatches || EMPTY).filter((m) => getRowSportId(m) === effectiveSportId)
    );
    if (fromAll.length) {
      goodCacheRef.current.set(effectiveSportId, fromAll);
      return fromAll;
    }

    const cached = goodCacheRef.current.get(effectiveSportId);
    if (Array.isArray(cached) && cached.length) return cached;

    return EMPTY;
  }, [isAllSportsMode, sportMatches, allMatches, effectiveSportId]);

  // ---- Helpers ----
  const passesSearch = (m) => {
    if (!searchTerm) return true;
    const term = normalize(searchTerm);
    const teams = normalize(getTeamsText(m));
    const comp = normalize(m?.competitionName || m?.competition || m?.competitionId || '');
    const sportNm = normalize(m?.sport || SPORT_NAMES[getRowSportId(m)] || '');
    return teams.includes(term) || comp.includes(term) || sportNm.includes(term);
  };

  const sportTitle = useMemo(() => {
    return SPORT_NAMES[effectiveSportId] || 'Sport';
  }, [effectiveSportId]);

  // ---- Date helpers ----
  const { now, startOfToday, startOfTomorrow, startOfDayAfterTomorrow } = useMemo(() => {
    const n = new Date();
    const sot = new Date(n); sot.setHours(0, 0, 0, 0);
    const sotr = new Date(sot.getTime() + 24 * 60 * 60 * 1000);
    const sodAt = new Date(sotr.getTime() + 24 * 60 * 60 * 1000);
    return { now: n, startOfToday: sot, startOfTomorrow: sotr, startOfDayAfterTomorrow: sodAt };
  }, []);

  /* ----------------------- NEW: All Sports • Live Now UI -------------------- */

  // Group live rows by sport name, then sort by time
  const liveGroups = useMemo(() => {
    if (!isAllSportsMode) return [];
    const groups = new Map();
    for (const r of allLiveRows) {
      // Hide "Set ..." rows completely
      if (isSetHeader(getTeamsText(r))) continue;
      if (!passesSearch(r)) continue;

      const sportNm = r.sport || SPORT_NAMES[getRowSportId(r)] || 'Other';
      if (!groups.has(sportNm)) groups.set(sportNm, []);
      groups.get(sportNm).push(r);
    }
    // sort items by date+time ascending
    for (const [, arr] of groups) {
      arr.sort((a, b) => {
        const aDT = parseDate(`${a.date || ''}T${a.time || '00:00'}:00Z`) || 0;
        const bDT = parseDate(`${b.date || ''}T${b.time || '00:00'}:00Z`) || 0;
        return aDT - bDT;
      });
    }
    // sort groups alpha
    return Array.from(groups.entries()).sort(([a], [b]) =>
      a.toLowerCase().localeCompare(b.toLowerCase())
    );
  }, [isAllSportsMode, allLiveRows, searchTerm]);

  const renderLiveGroupTable = (sportName, rows) => {
    if (!rows?.length) return null;
    return (
      <div className="table-responsive mb-5" key={`grp-${sportName}`}>
        <h4 className="white">{sportName} — Live</h4>
        <table className="table table-bordered table-hover glow-border">
          <thead className="table-dark">
            <tr>
              <th>Teams</th>
              <th>Date</th>
              <th>Time</th>
              <th>Status</th>
              <th>Competition</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, idx) => {
              const teams = getTeamsText(m);
              const eid = String(m.eventId || `${sportName}-${idx}`);
              const playDisabled = String(m.status).toLowerCase() === 'ended';
              return (
                <tr key={eid}>
                  <td>{teams}</td>
                  <td>{fmtDate(m.date || m.openDate)}</td>
                  <td>{fmtTime(m.time || m.openDate)}</td>
                  <td><StatusBadge status={(m.status || 'live').toLowerCase()} /></td>
                  <td>{m.competition || m.competitionName || 'N/A'}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={(e) => !playDisabled && handlePlay(eid, m?.markets, e, m)}
                      disabled={playDisabled}
                      title={playDisabled ? 'Match ended' : 'Open tips'}
                    >
                      {playDisabled ? 'Closed' : 'Play'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderLiveGroupCards = (sportName, rows) => {
    if (!rows?.length) return null;
    return (
      <div className="mb-4" key={`grp-m-${sportName}`}>
        <h5 className="white mb-3">{sportName} — Live</h5>
        <div className="d-grid gap-3">
          {rows.map((m, idx) => {
            const teams = getTeamsText(m);
            const eid = String(m.eventId || `${sportName}-m-${idx}`);
            const playDisabled = String(m.status).toLowerCase() === 'ended';
            return (
              <div key={eid} className="card shadow-sm">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <div className="fw-bold">{teams}</div>
                    <StatusBadge status={(m.status || 'live').toLowerCase()} />
                  </div>
                  <div className="text-muted small mb-2">
                    {fmtDate(m.date || m.openDate)} • {fmtTime(m.time || m.openDate)}
                  </div>
                  <div className="mb-3">
                    <span className="badge bg-secondary">
                      {m.competition || m.competitionName || 'N/A'}
                    </span>
                  </div>
                  <button
                    className="btn btn-primary w-100"
                    onClick={() => !playDisabled && handlePlay(eid, m?.markets, undefined, m)}
                    disabled={playDisabled}
                    title={playDisabled ? 'Match ended' : 'Open tips'}
                  >
                    {playDisabled ? 'Closed' : 'Play'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  /* ------------------------- Existing Sport View UI ------------------------- */

  // ---- Partition by status/date (sport view only) ----
  const { todayMatches, tomorrowMatches, laterMatches } = useMemo(() => {
    if (isAllSportsMode) {
      return { todayMatches: EMPTY, tomorrowMatches: EMPTY, laterMatches: EMPTY };
    }

    const today = [];
    const tomorrow = [];
    const later = [];

    // FILTER OUT "Set ..." rows upfront
    const filtered = (sportRows || []).filter((m) => !isSetHeader(getTeamsText(m)));

    filtered.forEach((m) => {
      const status = wireStatus(m, now, startOfToday);
      if (status === 'ended') return; // skip ended entirely
      const d = parseDate(m?.openDate);
      if (!d) {
        later.push(m);
        return;
      }
      if (d >= startOfToday && d < startOfTomorrow) {
        today.push(m);
      } else if (d >= startOfTomorrow && d < startOfDayAfterTomorrow) {
        tomorrow.push(m);
      } else if (d >= startOfDayAfterTomorrow) {
        later.push(m);
      }
    });

    const sortAsc = (a, b) => {
      const da = parseDate(a?.openDate) || 0;
      const db = parseDate(b?.openDate) || 0;
      return da - db;
    };

    today.sort(sortAsc);
    tomorrow.sort(sortAsc);
    later.sort(sortAsc);

    return { todayMatches: today, tomorrowMatches: tomorrow, laterMatches: later };
  }, [isAllSportsMode, sportRows, now, startOfToday, startOfTomorrow, startOfDayAfterTomorrow]);

  // ===== include derived sportId (and competitionId if present) when navigating from "All Sports" live view
  const handlePlay = (eventIdLike, markets = [], e, row = null) => {
    e?.preventDefault();
    const mid = pickDefaultMarketId(markets);
    const qs = new URLSearchParams();

    const eventId = eventIdLike ?? '';
    if (eventId) qs.append('eventId', eventId);

    if (!isAllSportsMode) {
      if (effectiveSportId) qs.append('sportId', effectiveSportId);
      if (competitionId) qs.append('competitionId', competitionId);
    } else if (row) {
      const sid = sportIdFromRow(row);
      if (sid) qs.append('sportId', sid);
      if (row.competitionId) qs.append('competitionId', String(row.competitionId));
    }

    if (mid) qs.append('marketId', mid);

    navigate(`/ViewTip?${qs.toString()}`);
  };

  /* --------------------------- Elegant Shimmer UI --------------------------- */

  const HeaderLoader = () => (
    <>
      <div className="loader-head" aria-hidden="true">
        <div className="skel loader-title" />
        <div className="d-flex align-items-center gap-2">
          <div className="skel skel-chip" style={{ width: 120 }} />
          <div className="skel skel-chip" />
        </div>
      </div>
      <div className="progress-thin rounded-12" />
    </>
  );

  const renderTableSkeleton = () => (
    <div className="table-responsive mb-4" aria-busy="true" aria-live="polite">
      <HeaderLoader />
      <table className="table table-bordered table-hover glow-border table-skel">
        <thead className="table-dark">
          <tr>
            <th>Teams</th>
            <th>Date</th>
            <th>Time</th>
            <th>Status</th>
            <th>Competition</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 7 }).map((_, i) => (
            <tr key={`sk-${i}`}>
              <td>
                <div className="skel skel-line" style={{ width: '70%' }} />
                <div className="skel skel-line" style={{ width: '45%' }} />
              </td>
              <td><div className="skel skel-line" style={{ width: '60%' }} /></td>
              <td><div className="skel skel-line" style={{ width: '50%' }} /></td>
              <td><div className="skel skel-badge" /></td>
              <td><div className="skel skel-line" style={{ width: '65%' }} /></td>
              <td><div className="skel skel-btn" style={{ width: 96 }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderCardsSkeleton = () => (
    <div className="mb-3" aria-busy="true" aria-live="polite">
      <HeaderLoader />
      <div className="d-grid gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={`msk-${i}`} className="card-skel">
            <div className="row1">
              <div className="skel skel-line" style={{ width: '60%' }} />
              <div className="skel skel-badge" />
            </div>
            <div className="row2">
              <div className="skel skel-line" style={{ width: 120, height: 10, margin: 0 }} />
              <div className="skel skel-line" style={{ width: 80, height: 10, margin: 0 }} />
            </div>
            <div className="row3">
              <div className="skel skel-chip" style={{ width: 140 }} />
            </div>
            <div className="row4">
              <div className="skel skel-btn" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // ---- Loading / Error ----
  const isLoadingAny =
    (isAllSportsMode
      ? loadingAllLiveMatches && !allLiveRows.length
      : (loadingSportMatches || loadingMatches) && sportRows.length === 0);
  const error = matchError || null;

  // ---- Desktop renderer (table) ----
  const renderTableSection = (list, label) => {
    // extra guard: also remove "Set ..." here
    const shown = list
      .filter((m) => !isSetHeader(getTeamsText(m)))
      .filter(passesSearch);

    if (!shown.length) return null;
    return (
      <div className="table-responsive mb-5">
        <h4 className="white">{label} Matches</h4>
        <table className="table table-bordered table-hover glow-border">
          <thead className="table-dark">
            <tr>
              <th>Teams</th>
              <th>Date</th>
              <th>Time</th>
              <th>Status</th>
              <th>Competition</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m, idx) => {
              const teams = getTeamsText(m) || '—';
              const status = wireStatus(m, now, startOfToday);
              const eid =
                m?.eventId ??
                m?.event_id ??
                m?.event?.id ??
                m?.id ??
                `${label}-${idx}`;
              const playDisabled = status === 'ended';
              return (
                <tr key={String(eid)}>
                  <td>{teams}</td>
                  <td>{fmtDate(m?.openDate)}</td>
                  <td>{fmtTime(m?.openDate)}</td>
                  <td><StatusBadge status={status} /></td>
                  <td>{m?.competitionName || m?.competitionId || 'N/A'}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={(e) => !playDisabled && handlePlay(eid, m?.markets, e, m)}
                      disabled={playDisabled}
                      title={playDisabled ? 'Match ended' : 'Open tips'}
                    >
                      {playDisabled ? 'Closed' : 'Play'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // ---- Mobile renderer (cards, no table) ----
  const renderCardsSection = (list, label) => {
    // extra guard: also remove "Set ..." here
    const shown = list
      .filter((m) => !isSetHeader(getTeamsText(m)))
      .filter(passesSearch);

    if (!shown.length) return null;

    return (
      <div className="mb-4">
        <h5 className="white mb-3">{label} Matches</h5>
        <div className="d-grid gap-3">
          {shown.map((m, idx) => {
            const teams = getTeamsText(m) || '—';
            const status = wireStatus(m, now, startOfToday);
            const eid =
              m?.eventId ??
              m?.event_id ??
              m?.event?.id ??
              m?.id ??
              `${label}-m-${idx}`;
            const playDisabled = status === 'ended';
            return (
              <div key={String(eid)} className="card shadow-sm">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <div className="fw-bold">{teams}</div>
                    <StatusBadge status={status} />
                  </div>
                  <div className="text-muted small mb-2">
                    {fmtDate(m?.openDate)} • {fmtTime(m?.openDate)}
                  </div>
                  <div className="mb-3">
                    <span className="badge bg-secondary">
                      {m?.competitionName || m?.competitionId || 'N/A'}
                    </span>
                  </div>
                  <button
                    className="btn btn-primary w-100"
                    onClick={() => !playDisabled && handlePlay(eid, m?.markets, undefined, m)}
                    disabled={playDisabled}
                    title={playDisabled ? 'Match ended' : 'Open tips'}
                  >
                    {playDisabled ? 'Closed' : 'Play'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ---- Loading / Error / All-Sports vs Single-Sport ----
  if (isLoadingAny) {
    return (
      <div className="container" aria-busy="true">
        {/* Desktop */}
        <div className="d-none d-md-block">{renderTableSkeleton()}</div>
        {/* Mobile */}
        <div className="d-block d-md-none">{renderCardsSkeleton()}</div>
      </div>
    );
  }

  if (error) {
    return <div className="text-danger text-center my-4">Error: {String(error)}</div>;
  }

  /* ----------------------- Render: All Sports (default) --------------------- */
  if (isAllSportsMode) {
    const total = liveGroups.reduce((sum, [, rows]) => sum + rows.length, 0);
    return (
      <div className="container">
        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h3 className="white mb-0">All Sports • Live Now</h3>
          <div className="text-muted">
            {total} live match{total === 1 ? '' : 'es'}
          </div>
        </div>

        {/* Search */}
        <div className="mb-4 search-box-dark">
          <input
            className="form-control form-control-lg search-dark-input"
            placeholder="🔍 Search teams, competitions or sports…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Desktop: sport groups as tables */}
        <div className="d-none d-md-block">
          {liveGroups.length === 0 && (
            <div className="text-center text-muted my-5">No live matches right now.</div>
          )}
          {liveGroups.map(([sportName, rows]) => renderLiveGroupTable(sportName, rows))}
        </div>

        {/* Mobile: sport groups as cards */}
        <div className="d-block d-md-none">
          {liveGroups.length === 0 && (
            <div className="text-center text-muted my-5">No live matches right now.</div>
          )}
          {liveGroups.map(([sportName, rows]) => renderLiveGroupCards(sportName, rows))}
        </div>
      </div>
    );
  }

  /* -------------------------- Render: Single Sport -------------------------- */

  const showEmpty =
    !todayMatches.length &&
    !tomorrowMatches.length &&
    !laterMatches.length;

  return (
    <div className="container">
      {/* Header with sport name */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h3 className="white mb-0">{sportTitle}</h3>
        <div className="text-muted">
          {sportRows.filter((m) => !isSetHeader(getTeamsText(m))).length} match
          {sportRows.filter((m) => !isSetHeader(getTeamsText(m))).length === 1 ? '' : 'es'}
        </div>
      </div>

      {/* Search box */}
      <div className="mb-4 search-box-dark">
        <input
          className="form-control form-control-lg search-dark-input"
          placeholder="🔍 Search teams or competitions…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Desktop / Tablet (table) */}
      <div className="d-none d-md-block">
        {renderTableSection(todayMatches, 'Today / Live')}
        {renderTableSection(tomorrowMatches, 'Tomorrow')}
        {laterMatches.length > 0 && renderTableSection(laterMatches, 'Upcoming')}
        {showEmpty && (
          <div className="text-center text-muted my-5">
            No matches found for {SPORT_NAMES[effectiveSportId] || 'this sport'}.
          </div>
        )}
      </div>

      {/* Mobile (cards only, no table) */}
      <div className="d-block d-md-none">
        {renderCardsSection(todayMatches, 'Today / Live')}
        {renderCardsSection(tomorrowMatches, 'Tomorrow')}
        {laterMatches.length > 0 && renderCardsSection(laterMatches, 'Upcoming')}
        {showEmpty && (
          <div className="text-center text-muted my-5">
            No matches found for {SPORT_NAMES[effectiveSportId] || 'this sport'}.
          </div>
        )}
      </div>
    </div>
  );
}
