// controller/sgoUiController.js
// CommonJS controller focused on UI:
//  1) list/filter sports
//  2) list events under a sport (sportID or sport name)
//  3) list all events grouped by sport (optional sport filter)
//  4) get single event detail (odds + status)

const { getSports, getEventsWindow, getEventsByIDs } = require("../services/sgoService");

/* ---------------------------- small utils -------------------------------- */
const parseBool = (v, fb = undefined) => {
  if (v === undefined || v === null) return fb;
  if (typeof v === "boolean") return v;
  const s = String(v).trim().toLowerCase();
  if (s === "true") return true;
  if (s === "false") return false;
  return fb;
};
const toISO = (v) => (v instanceof Date ? v.toISOString() : v || undefined);

/** allow either v1-style or v2-style query names */
function normalizeOddsQuery(q = {}) {
  const oddIDs = q.oddID || q.oddIDs || undefined; // v2 oddID or your old oddIDs
  const includeOpposingOddIDs =
    q.includeOpposingOdds !== undefined
      ? parseBool(q.includeOpposingOdds)
      : parseBool(q.includeOpposingOddIDs);
  return { oddIDs, includeOpposingOddIDs };
}

/** build a map: sportID -> {sportID, name, shortName}, plus name lookup (case-insensitive) */
async function buildSportLookups() {
  const raw = await getSports();
  const list = Array.isArray(raw?.data) ? raw.data : raw || [];
  const byID = {};
  const nameToID = {};
  list.forEach((s) => {
    byID[s.sportID] = s;
    const n1 = s.name ? s.name.toLowerCase() : "";
    const n2 = s.shortName ? s.shortName.toLowerCase() : "";
    if (n1) nameToID[n1] = s.sportID;
    if (n2) nameToID[n2] = s.sportID;
  });
  return { list, byID, nameToID };
}

/** resolve a single user-supplied sport (ID or name) into a sportID */
async function resolveSportID(input) {
  if (!input) return null;
  const val = String(input).trim();
  const up = val.toUpperCase();
  const { byID, nameToID } = await buildSportLookups();
  if (byID[up]) return up; // already a sportID
  const idFromName = nameToID[val.toLowerCase()];
  return idFromName || null;
}

/** resolve all sportIDs we should query (either specific or every sport) */
async function getRequestedSportIDs(optionalFilter) {
  const { list } = await buildSportLookups();
  if (!optionalFilter) return list.map((s) => s.sportID);
  const one = await resolveSportID(optionalFilter);
  return one ? [one] : []; // empty if unknown filter
}

/* --------------------------- mappers for UI --------------------------- */

const shapeSport = (s) => ({
  sportID: s.sportID,
  name: s.name || s.shortName || s.sportID,
  shortName: s.shortName || s.name || s.sportID,
});

const shapeEventListItem = (e) => ({
  eventID: e.eventID,
  sportID: e.sportID || (e.leagueID && e.leagueID.split("_")[0]) || "",
  leagueID: e.leagueID,
  type: e.type,
  startsAt: e?.status?.startsAt || null,
  started: !!e?.status?.started,
  live: !!e?.status?.live,
  finalized: !!e?.status?.finalized,
  cancelled: !!e?.status?.cancelled,
  statusLabelShort: e?.status?.displayShort || "",
  statusLabelLong: e?.status?.displayLong || "",
  teams: {
    home: {
      teamID: e?.teams?.home?.teamID,
      name:
        e?.teams?.home?.names?.medium ||
        e?.teams?.home?.names?.long ||
        e?.teams?.home?.names?.short,
      short: e?.teams?.home?.names?.short,
      medium: e?.teams?.home?.names?.medium,
      long: e?.teams?.home?.names?.long,
      colors: e?.teams?.home?.colors,
    },
    away: {
      teamID: e?.teams?.away?.teamID,
      name:
        e?.teams?.away?.names?.medium ||
        e?.teams?.away?.names?.long ||
        e?.teams?.away?.names?.short,
      short: e?.teams?.away?.names?.short,
      medium: e?.teams?.away?.names?.medium,
      long: e?.teams?.away?.names?.long,
      colors: e?.teams?.away?.colors,
    },
  },
});

const groupOddsForUI = (oddsObj = {}) => {
  const items = Object.values(oddsObj || {});
  const byMarket = {};
  items.forEach((o) => {
    const market = o.marketName || "Other";
    if (!byMarket[market]) byMarket[market] = [];
    byMarket[market].push({
      oddID: o.oddID,
      opposingOddID: o.opposingOddID || null,
      marketName: o.marketName,
      statID: o.statID,
      statEntityID: o.statEntityID,
      periodID: o.periodID,
      betTypeID: o.betTypeID,
      sideID: o.sideID,
      started: !!o.started,
      ended: !!o.ended,
      cancelled: !!o.cancelled,
      fairOdds: o.fairOdds ?? null,
      fairSpread: o.fairSpread ?? null,
      fairOverUnder: o.fairOverUnder ?? null,
      bookOddsAvailable: !!o.bookOddsAvailable,
      fairOddsAvailable: !!o.fairOddsAvailable,
      bookOdds: o.bookOdds ?? null,
      bookSpread: o.bookSpread ?? null,
      bookOverUnder: o.overUnder ?? o.bookOverUnder ?? null,
      byBookmaker: o.byBookmaker || {},
    });
  });
  return Object.keys(byMarket).map((marketName) => ({
    marketName,
    items: byMarket[marketName],
  }));
};

const shapeEventDetail = (e) => ({
  eventID: e.eventID,
  sportID: e.sportID || (e.leagueID && e.leagueID.split("_")[0]) || "",
  leagueID: e.leagueID,
  type: e.type,
  status: {
    hardStart: !!e?.status?.hardStart,
    started: !!e?.status?.started,
    completed: !!e?.status?.completed,
    live: !!e?.status?.live,
    finalized: !!e?.status?.finalized,
    cancelled: !!e?.status?.cancelled,
    ended: !!e?.status?.ended,
    delayed: !!e?.status?.delayed,
    currentPeriodID: e?.status?.currentPeriodID || "",
    previousPeriodID: e?.status?.previousPeriodID || "",
    startsAt: e?.status?.startsAt || null,
    displayShort: e?.status?.displayShort || "",
    displayLong: e?.status?.displayLong || "",
    oddsPresent: !!e?.status?.oddsPresent,
    oddsAvailable: !!e?.status?.oddsAvailable,
  },
  teams: {
    home: {
      teamID: e?.teams?.home?.teamID,
      statEntityID: e?.teams?.home?.statEntityID,
      names: e?.teams?.home?.names,
      colors: e?.teams?.home?.colors,
    },
    away: {
      teamID: e?.teams?.away?.teamID,
      statEntityID: e?.teams?.away?.statEntityID,
      names: e?.teams?.away?.names,
      colors: e?.teams?.away?.colors,
    },
  },
  markets: groupOddsForUI(e?.odds || {}),
  players: e?.players || {},
  results: e?.results || {},
});

/* ========================== CONTROLLERS ========================== */

/**
 * GET /api/sgo/ui/sports
 * Optional: ?q=cri (filters by name/shortName contains, case-insensitive)
 */
const uiListSports = async (req, res) => {
  try {
    const q = (req.query.q || "").toString().trim().toLowerCase();
    const raw = await getSports();
    const list = Array.isArray(raw?.data) ? raw.data : raw || [];
    let shaped = list.map(shapeSport);
    if (q) {
      shaped = shaped.filter(
        (s) =>
          s.sportID.toLowerCase().includes(q) ||
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.shortName && s.shortName.toLowerCase().includes(q))
      );
    }
    return res.json({ success: true, count: shaped.length, data: shaped });
  } catch (e) {
    console.error("uiListSports:", e?.data || e.message);
    return res.status(500).json({ success: false, error: e.message, details: e?.data });
  }
};

/**
 * NEW: GET /api/sgo/ui/events
 * Returns events grouped by sport. Optional filter:
 *   - sport=Cricket (or CRICKET)  -> only that sport
 * Query:
 *   - startsAfter?, startsBefore? (defaults: now → now+3d)
 *   - finalized? true/false
 *   - leagueID? (optional)
 *   - oddID?/oddIDs?, includeOpposingOdds?/includeOpposingOddIDs?
 */
const uiListAllEventsGrouped = async (req, res) => {
  try {
    let { startsAfter, startsBefore, finalized, leagueID, sport } = req.query;
    const { oddIDs, includeOpposingOddIDs } = normalizeOddsQuery(req.query);

    // compute which sportIDs to request (all or 1)
    const sportIDs = await getRequestedSportIDs(sport);
    if (!sportIDs.length) {
      return res.json({ success: true, count: 0, data: [] });
    }

    // default window
    const now = new Date();
    const in3d = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    if (!startsAfter) startsAfter = now.toISOString();
    if (!startsBefore) startsBefore = in3d.toISOString();

    // v2 supports comma-separated sportID list
    const raw = await getEventsWindow({
      sportID: sportIDs.join(","), // all requested sports
      leagueID,
      startsAfter: toISO(startsAfter),
      startsBefore: toISO(startsBefore),
      finalized: parseBool(finalized),
      oddIDs,
      includeOpposingOddIDs,
    });

    const items = Array.isArray(raw?.data) ? raw.data : raw || [];
    // group by sportID for UI
    const buckets = {};
    items.forEach((e) => {
      const sid = e.sportID || (e.leagueID && e.leagueID.split("_")[0]) || "UNKNOWN";
      if (!buckets[sid]) buckets[sid] = [];
      buckets[sid].push(shapeEventListItem(e));
    });

    // sort each bucket by time
    Object.keys(buckets).forEach((k) => {
      buckets[k].sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
    });

    // flatten to an array of { sportID, events: [...] }
    const data = Object.keys(buckets).map((sid) => ({
      sportID: sid,
      events: buckets[sid],
    }));

    return res.json({ success: true, count: data.length, data });
  } catch (e) {
    console.error("uiListAllEventsGrouped:", e?.data || e.message);
    return res.status(500).json({ success: false, error: e.message, details: e?.data });
  }
};

/**
 * GET /api/sgo/ui/sports/:sportID/events
 * :sportID can be real ID (e.g., CRICKET) OR a human name (e.g., Cricket).
 * Query:
 *   - startsAfter?, startsBefore? (ISO). Defaults to now → now+3d
 *   - finalized? true/false
 *   - leagueID?
 *   - oddID?/oddIDs?, includeOpposingOdds?/includeOpposingOddIDs?
 */
const uiListEventsBySport = async (req, res) => {
  try {
    const supplied = req.params.sportID;
    const resolved = await resolveSportID(supplied);
    if (!resolved) {
      return res.status(400).json({ success: false, error: "Unknown sport. Use a valid ID or name." });
    }

    let { startsAfter, startsBefore, finalized, leagueID } = req.query;
    const { oddIDs, includeOpposingOddIDs } = normalizeOddsQuery(req.query);

    // default 3‑day window if not provided
    const now = new Date();
    const in3d = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    if (!startsAfter) startsAfter = now.toISOString();
    if (!startsBefore) startsBefore = in3d.toISOString();

    const raw = await getEventsWindow({
      sportID: resolved,
      leagueID,
      startsAfter: toISO(startsAfter),
      startsBefore: toISO(startsBefore),
      finalized: parseBool(finalized),
      oddIDs,
      includeOpposingOddIDs,
    });

    const items = Array.isArray(raw?.data) ? raw.data : raw;
    const shaped = (items || []).map(shapeEventListItem);
    shaped.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));

    return res.json({ success: true, count: shaped.length, data: shaped });
  } catch (e) {
    console.error("uiListEventsBySport:", e?.data || e.message);
    return res.status(500).json({ success: false, error: e.message, details: e?.data });
  }
};

/**
 * GET /api/sgo/ui/events/:eventID
 * Single match detail with grouped odds + status.
 * Query:
 *   - oddID?/oddIDs?, includeOpposingOdds?/includeOpposingOddIDs?
 */
const uiGetEventDetail = async (req, res) => {
  try {
    const { eventID } = req.params;
    if (!eventID) {
      return res.status(400).json({ success: false, error: "eventID is required in path." });
    }

    const { oddIDs, includeOpposingOddIDs } = normalizeOddsQuery(req.query);

    const raw = await getEventsByIDs(eventID, {
      oddIDs,
      includeOpposingOddIDs,
    });

    const events = Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : [];
    const event = events[0];
    if (!event) {
      return res.status(404).json({ success: false, error: "Event not found" });
    }

    const shaped = shapeEventDetail(event);
    return res.json({ success: true, data: shaped });
  } catch (e) {
    console.error("uiGetEventDetail:", e?.data || e.message);
    return res.status(500).json({ success: false, error: e.message, details: e?.data });
  }
};
const uiListEventsBySportName = async (req, res) => {
  try {
    const { sportName } = req.params;
    if (!sportName) {
      return res.status(400).json({ success: false, error: "sportName is required in path." });
    }

    // resolve from human name → canonical sportID (e.g., "Cricket" → "CRICKET")
    const resolved = await resolveSportID(sportName);
    if (!resolved) {
      return res.status(400).json({ success: false, error: "Unknown sport name." });
    }

    let { startsAfter, startsBefore, finalized, leagueID } = req.query;
    const { oddIDs, includeOpposingOddIDs } = normalizeOddsQuery(req.query);

    // default 3‑day window
    const now = new Date();
    const in3d = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    if (!startsAfter) startsAfter = now.toISOString();
    if (!startsBefore) startsBefore = in3d.toISOString();

    const raw = await getEventsWindow({
      sportID: resolved,
      leagueID,
      startsAfter: toISO(startsAfter),
      startsBefore: toISO(startsBefore),
      finalized: parseBool(finalized),
      oddIDs,
      includeOpposingOddIDs,
    });

    const items = Array.isArray(raw?.data) ? raw.data : raw || [];
    const shaped = items.map(shapeEventListItem);
    shaped.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));

    return res.json({ success: true, count: shaped.length, data: shaped });
  } catch (e) {
    console.error("uiListEventsBySportName:", e?.data || e.message);
    return res.status(500).json({ success: false, error: e.message, details: e?.data });
  }
};

module.exports = {
  uiListSports,            // GET /api/sgo/ui/sports?q=crick
  uiListAllEventsGrouped,  // GET /api/sgo/ui/events?sport=Cricket
  uiListEventsBySport,     // GET /api/sgo/ui/sports/:sportID/events   (ID or Name)
  uiGetEventDetail,        // GET /api/sgo/ui/events/:eventID
  uiListEventsBySportName,
};
