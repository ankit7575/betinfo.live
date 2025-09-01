// src/pages/home/SportsBar.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { providerListEventTypes } from '../../actions/matchAndOddsActions';
import './SportsBar.css';

// Icons
import {
  GiCricketBat,
  GiSoccerBall,
  GiTennisRacket,
  GiRugbyConversion,
  GiHorseHead,
  GiBoxingGlove,
  GiHockey,
  GiDart,
  GiEightBall,
} from 'react-icons/gi';
import {
  TbBallBasketball,
  TbBallVolleyball,
  TbBallBaseball,
  TbBallAmericanFootball,
  TbBallFootball,
  TbChevronLeft,
  TbChevronRight,
  TbSearch,
} from 'react-icons/tb';
import { FaFlagCheckered } from 'react-icons/fa';

const EMPTY = Object.freeze([]);
const PINNED_ORDER = Object.freeze(['4', '1', '2', '7522']); // Cricket, Soccer, Tennis, Basketball

const safeString = (v) => (v == null ? '' : String(v));

/** Pick an icon based on sport name (very defensive) */
const iconForSport = (name = '') => {
  const n = safeString(name).toLowerCase();
  if (n.includes('soccer') || (n.includes('football') && !n.includes('american'))) return GiSoccerBall;
  if (n.includes('tennis')) return GiTennisRacket;
  if (n.includes('cricket')) return GiCricketBat;
  if (n.includes('basketball')) return TbBallBasketball;
  if (n.includes('rugby')) return GiRugbyConversion;
  if (n.includes('horse')) return GiHorseHead;
  if (n.includes('boxing')) return GiBoxingGlove;
  if (n.includes('volleyball')) return TbBallVolleyball;
  if (n.includes('baseball')) return TbBallBaseball;
  if (n.includes('american football')) return TbBallAmericanFootball;
  if (n.includes('ice hockey') || n === 'hockey') return GiHockey;
  if (n.includes('darts')) return GiDart;
  if (n.includes('snooker')) return GiEightBall;
  if (n.includes('motor') || n.includes('racing')) return FaFlagCheckered;
  return TbBallFootball;
};

/** Normalize array from many possible shapes */
const rowsFrom = (payload) => {
  if (!payload) return EMPTY;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.providerEventTypes)) return payload.providerEventTypes;
  return EMPTY;
};

export default function SportsBar({
  selectedSportId,
  onSelect,
  onSelectCompetition, // clear comp when sport changes
}) {
  const dispatch = useDispatch();
  const railRef = useRef(null);

  const [filter, setFilter] = useState('');

  // Try modular slice first; fallback to monolithic
  const modularSlice = useSelector((s) => s.matchProviderEventTypes);
  const monolithicSlice = useSelector((s) => s.match);
  const providerSlice = modularSlice ?? monolithicSlice ?? {};

  // Loading + error (defensive against weird shapes)
  const loadingSports = Boolean(
    (providerSlice && (providerSlice.loadingProviderEventTypes ?? providerSlice.loading)) ?? false
  );
  const sportsError = providerSlice?.error ?? null;

  // Raw list
  const rawSports = providerSlice?.rows ?? providerSlice?.providerEventTypes ?? providerSlice ?? EMPTY;

  // Fetch once
  useEffect(() => {
    dispatch(providerListEventTypes());
  }, [dispatch]);

  // Normalize + unique + sort
  const sportsAll = useMemo(() => {
    const list = rowsFrom(rawSports);

    const uniq = new Map();
    for (const row of list) {
      const sportId = safeString(row?.sportId ?? row?.eventType?.id ?? row?.id ?? '');
      const sportName = safeString(row?.sportName ?? row?.eventType?.name ?? row?.name ?? '');
      const marketCount = Number(row?.marketCount ?? 0);
      if (!sportId) continue;

      if (!uniq.has(sportId)) {
        uniq.set(sportId, { sportId, sportName, marketCount });
      } else if (!uniq.get(sportId).sportName && sportName) {
        const prev = uniq.get(sportId);
        uniq.set(sportId, { ...prev, sportName });
      }
    }

    const arr = Array.from(uniq.values());
    arr.sort((a, b) => {
      const A = a.sportName || '';
      const B = b.sportName || '';
      return A.localeCompare(B, undefined, { sensitivity: 'base' });
    });

    return arr;
  }, [rawSports]);

  // Pinned order (Cricket, Soccer, Tennis, Basketball if present)
  const { pinned, rest } = useMemo(() => {
    if (!Array.isArray(sportsAll)) return { pinned: EMPTY, rest: EMPTY };
    const pin = [];
    const seen = new Set();

    for (const id of PINNED_ORDER) {
      const f = sportsAll.find((s) => safeString(s.sportId) === safeString(id));
      if (f) {
        pin.push(f);
        seen.add(safeString(f.sportId));
      }
    }
    const remaining = sportsAll.filter((s) => !seen.has(safeString(s.sportId)));
    return { pinned: pin, rest: remaining };
  }, [sportsAll]);

  // Apply filter
  const norm = (s) => safeString(s).toLowerCase().trim();
  const filteredPinned = useMemo(
    () => pinned.filter((s) => norm(s.sportName).includes(norm(filter))),
    [pinned, filter]
  );
  const filteredRest = useMemo(
    () => rest.filter((s) => norm(s.sportName).includes(norm(filter))),
    [rest, filter]
  );
  const filteredAll = useMemo(
    () => [...(filteredPinned || EMPTY), ...(filteredRest || EMPTY)],
    [filteredPinned, filteredRest]
  );

  const handleSportClick = (id) => {
    const sid = safeString(id);
    onSelect?.(sid);
    onSelectCompetition?.(null);

    // Smooth-scroll to top if supported (no try/catch with empty block)
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Scroll helpers
  const scrollBy = (px) => {
    const el = railRef.current;
    if (!el) return;
    try {
      el.scrollBy({ left: px, behavior: 'smooth' });
    } catch {
      // Fallback without smooth behavior for older engines
      el.scrollLeft = (el.scrollLeft || 0) + px;
    }
  };

  const renderPill = (s) => {
    const sid = safeString(s?.sportId);
    const sname = safeString(s?.sportName) || 'Sport';
    const active = safeString(selectedSportId || '') === sid;
    const Icon = iconForSport(sname);
    return (
      <button
        type="button"
        key={sid || sname}
        className={`sportPillBtn ${active ? 'is-active' : ''}`}
        onClick={() => handleSportClick(sid)}
        title={sname}
        disabled={loadingSports}
        aria-pressed={active}
      >
        <span className="pillIcon"><Icon size={18} /></span>
        <span className="pillLabel">{sname}</span>
      </button>
    );
  };

  return (
    <div className="sportsWrap">
      <div className="sportsTitleRow">
        <h3 className="sportsTitle">Browse Sports</h3>
        <div className="sportsRight">
          <div className="searchBox">
            <TbSearch size={18} />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search sports…"
              aria-label="Search sports"
            />
          </div>
        </div>
      </div>

      {/* Mobile-first: horizontal chip rail */}
      <div className="sportsRail">
        <div className="fadeEdge left" />
        <div className="fadeEdge right" />
        <div className="railInner" ref={railRef} role="tablist" aria-label="Sports">
          {loadingSports && !sportsAll.length
            ? Array.from({ length: 10 }).map((_, i) => (
                <span key={`skp-${i}`} className="sportPillBtn is-skeleton" aria-hidden="true">
                  <span className="sk sk-dot" />
                  <span className="sk sk-line" />
                </span>
              ))
            : (filteredAll || EMPTY).map(renderPill)}
        </div>

        {/* Desktop rail controls */}
        <button
          className="railCtrl left d-none d-md-flex"
          aria-label="Scroll left"
          onClick={() => scrollBy(-280)}
          type="button"
        >
          <TbChevronLeft size={20} />
        </button>
        <button
          className="railCtrl right d-none d-md-flex"
          aria-label="Scroll right"
          onClick={() => scrollBy(280)}
          type="button"
        >
          <TbChevronRight size={20} />
        </button>
      </div>

      {/* Desktop / tablet: auto-fit grid */}
      <div className="sportsGrid d-none d-md-grid" role="group" aria-label="All Sports Grid">
        {loadingSports && !sportsAll.length
          ? Array.from({ length: 12 }).map((_, i) => (
              <button key={`sk-${i}`} type="button" className="sportCardBtn is-skeleton" disabled aria-hidden="true">
                <span className="sportIcon"><span className="sk sk-icon" /></span>
                <span className="sportBody">
                  <span className="sportName"><span className="sk sk-line" /></span>
                </span>
              </button>
            ))
          : (filteredAll || EMPTY).map((s) => {
              const sid = safeString(s?.sportId);
              const sname = safeString(s?.sportName) || 'Sport';
              const active = safeString(selectedSportId || '') === sid;
              const Icon = iconForSport(sname);
              return (
                <button
                  type="button"
                  key={sid || sname}
                  className={`sportCardBtn ${active ? 'is-active' : ''}`}
                  onClick={() => handleSportClick(sid)}
                  title={sname}
                  disabled={loadingSports}
                  aria-pressed={active}
                >
                  <span className="sportIcon"><Icon size={20} /></span>
                  <span className="sportBody">
                    <span className="sportName">{sname}</span>
                  </span>
                </button>
              );
            })}
      </div>

      {!!sportsError && !loadingSports && (
        <div className="sportsError">⚠️ {safeString(sportsError)}</div>
      )}
    </div>
  );
}
