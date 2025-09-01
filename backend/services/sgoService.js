// services/sgoService.js
// CommonJS service that talks to SportsGameOdds v2.
// It adapts your controller's params (eventIDs, oddIDs, includeOpposingOddIDs)
// to SGO v2 params (eventID, oddID, includeOpposingOdds).

const sgo = require("../utils/sgoClient");
const cfg = require("../config");

/** Normalize + clean params: remove empty/null/undefined */
function cleanParams(obj = {}) {
  const out = {};
  Object.keys(obj).forEach((k) => {
    const v = obj[k];
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  });
  return out;
}

/** Map controller-style params → SGO v2 params */
function mapToV2Params(input = {}) {
  const {
    // common filters
    sportID,
    leagueID,
    teamID,
    playerID,
    type,
    oddsAvailable,
    oddsPresent,
    finalized,
    live,
    started,
    ended,
    cancelled,
    startsAfter,
    startsBefore,
    limit,
    cursor,

    // controller-style names (plural) we translate:
    eventIDs,
    oddIDs,
    includeOpposingOddIDs,

    // native v2 names (pass through if present)
    eventID,
    oddID,
    includeOpposingOdds,

    // optional extra v2 params you might use later
    includeAltLines,
    bookmakerID,
  } = input;

  // prefer explicit v2 names if caller provided them,
  // otherwise translate from your controller's names.
  const v2 = cleanParams({
    sportID,
    leagueID,
    teamID,
    playerID,
    type,
    oddsAvailable,
    oddsPresent,
    finalized,
    live,
    started,
    ended,
    cancelled,
    startsAfter,
    startsBefore,
    limit,
    cursor,
    includeAltLines,
    bookmakerID,

    // translations:
    eventID: eventID || (Array.isArray(eventIDs) ? eventIDs.join(",") : eventIDs),
    oddID: oddID || (Array.isArray(oddIDs) ? oddIDs.join(",") : oddIDs),
    includeOpposingOdds:
      includeOpposingOdds ??
      (typeof includeOpposingOddIDs === "boolean"
        ? includeOpposingOddIDs
        : cfg?.sgo?.includeOpposing),
  });

  return v2;
}

/** Cursor-pagination helper for /teams, /events endpoints */
async function fetchAllWithCursor(path, baseParams = {}, defaultLimit = 100) {
  let nextCursor = null;
  const all = [];
  do {
    const qp = mapToV2Params({
      ...baseParams,
      limit: baseParams.limit || defaultLimit,
      cursor: nextCursor || undefined,
    });

    const { data } = await sgo.get(path, { params: qp });
    // v2 usually returns { success, data, nextCursor? }
    const chunk = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
    all.push(...chunk);
    nextCursor = data?.nextCursor || null;
  } while (nextCursor);
  return all;
}

/* --------------------------- Public service API --------------------------- */

/** Sports (no pagination) */
async function getSports() {
  const { data } = await sgo.get("/sports");
  // v2 -> { success, data: [...] }
  return data?.data || data || [];
}

/** Teams by league/sport/teamID (paginated) */
async function getTeamsByLeague(leagueID) {
  return fetchAllWithCursor("/teams", { leagueID }, 100);
}

/**
 * Events in a time window (sportID/leagueID optional)
 * Accepts your controller names and maps to v2.
 * Supports pagination under the hood to return a full list.
 */
async function getEventsWindow(params = {}) {
  // Ensure v2 param names:
  const qp = mapToV2Params(params);
  return fetchAllWithCursor("/events", qp, qp.limit || 100);
}

/**
 * Fetch specific events by ID(s) (not paginated by default,
 * but if > limit, we still support cursor fetch)
 * @param {string|string[]} eventIDs  - your controller style
 * @param {object} extra              - may include oddIDs/includeOpposingOddIDs etc.
 */
async function getEventsByIDs(eventIDs, extra = {}) {
  const qp = mapToV2Params({
    ...extra,
    eventIDs, // translate to v2:eventID inside mapToV2Params
  });

  // Many times, asking specific IDs doesn't need pagination,
  // but we’ll still use the same fetchAllWithCursor to be safe.
  // If API returns full set in one go, this will do a single call.
  return fetchAllWithCursor("/events", qp, qp.limit || 100);
}

module.exports = {
  getSports,
  getTeamsByLeague,
  getEventsWindow,
  getEventsByIDs,
};
