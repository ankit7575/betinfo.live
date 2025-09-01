// controller/sgoController.js
const Event = require("../models/Event");
const Team = require("../models/Team");

// services (CommonJS)
const {
  getEventsWindow,
  getEventsByIDs,
  getTeamsByLeague,
  getSports,                 // <-- ADDED
} = require("../services/sgoService");

// mappers (CommonJS)
const { mapEvent, mapTeam } = require("../services/sgoMapper");

/* ---------------------------- small utils -------------------------------- */
const SGO_ODD_IDS = process.env.SGO_ODD_IDS || "";
const SGO_INCLUDE_OPPOSING =
  String(process.env.SGO_INCLUDE_OPPOSING || "").toLowerCase() === "true";

const parseBool = (v, fallback = undefined) => {
  if (v === undefined || v === null) return fallback;
  if (typeof v === "boolean") return v;
  const s = String(v).trim().toLowerCase();
  if (s === "true") return true;
  if (s === "false") return false;
  return fallback;
};

const toISO = (v) => (v instanceof Date ? v.toISOString() : v || undefined);

const pickOddIDs = (q) =>
  (q && q.oddIDs && String(q.oddIDs).trim()) || SGO_ODD_IDS || undefined;

const pickIncludeOpposing = (q) =>
  parseBool(q && q.includeOpposingOddIDs, SGO_INCLUDE_OPPOSING);

/* ------------------------------ controllers ------------------------------ */

/**
 * GET /api/sgo/sports
 * Simple proxy to SGO /sports (no DB).
 */
const apiGetSports = async (_req, res) => {
  try {
    const items = await getSports();
    return res.json({ success: true, count: items.length || 0, data: items });
  } catch (e) {
    console.error("apiGetSports:", e?.response?.data || e.message);
    return res
      .status(500)
      .json({ success: false, error: e.message, details: e?.response?.data });
  }
};

// GET /api/sgo/events
const apiGetEvents = async (req, res) => {
  try {
    const { sportID, leagueID, startsAfter, startsBefore, finalized } = req.query;

    if (!startsAfter || !startsBefore) {
      return res.status(400).json({
        success: false,
        error:
          "startsAfter and startsBefore are required (ISO strings, UTC recommended).",
      });
    }

    const items = await getEventsWindow({
      sportID,
      leagueID,
      startsAfter: toISO(startsAfter),
      startsBefore: toISO(startsBefore),
      finalized: parseBool(finalized),
      oddIDs: pickOddIDs(req.query),
      includeOpposingOddIDs: pickIncludeOpposing(req.query),
    });

    const shaped = items.map(mapEvent);
    return res.json({ success: true, count: shaped.length, data: shaped });
  } catch (e) {
    console.error("apiGetEvents:", e?.response?.data || e.message);
    return res
      .status(500)
      .json({ success: false, error: e.message, details: e?.response?.data });
  }
};

// GET /api/sgo/events/byids
const apiGetEventsByIDs = async (req, res) => {
  try {
    const { eventIDs } = req.query;
    if (!eventIDs) {
      return res
        .status(400)
        .json({ success: false, error: "eventIDs (comma-separated) is required." });
    }

    const items = await getEventsByIDs(eventIDs, {
      oddIDs: pickOddIDs(req.query),
      includeOpposingOddIDs: pickIncludeOpposing(req.query),
    });

    const shaped = items.map(mapEvent);
    return res.json({ success: true, count: shaped.length, data: shaped });
  } catch (e) {
    console.error("apiGetEventsByIDs:", e?.response?.data || e.message);
    return res
      .status(500)
      .json({ success: false, error: e.message, details: e?.response?.data });
  }
};

// POST /api/sgo/sync/upcoming
const apiSyncUpcomingToMongo = async (req, res) => {
  try {
    const { sportID, leagueID, startsAfter, startsBefore, finalized } = {
      ...req.query,
      ...req.body,
    };

    if (!startsAfter || !startsBefore) {
      return res.status(400).json({
        success: false,
        error:
          "startsAfter and startsBefore are required (ISO strings, UTC recommended).",
      });
    }

    const items = await getEventsWindow({
      sportID,
      leagueID,
      startsAfter: toISO(startsAfter),
      startsBefore: toISO(startsBefore),
      finalized: parseBool(finalized, false),
      oddIDs: pickOddIDs({ ...req.query, ...req.body }),
      includeOpposingOddIDs: pickIncludeOpposing({ ...req.query, ...req.body }),
    });

    const shaped = items.map(mapEvent);
    const { upserted } = await Event.upsertMany(shaped);

    return res.json({ success: true, upserted });
  } catch (e) {
    console.error("apiSyncUpcomingToMongo:", e?.response?.data || e.message);
    return res
      .status(500)
      .json({ success: false, error: e.message, details: e?.response?.data });
  }
};

// GET /api/sgo/teams/by-league
const apiGetTeamsByLeague = async (req, res) => {
  try {
    const { leagueID } = req.query;
    if (!leagueID) {
      return res
        .status(400)
        .json({ success: false, error: "leagueID is required." });
    }

    const items = await getTeamsByLeague(leagueID);
    const shaped = items.map(mapTeam);

    const { upserted } = await Team.upsertMany(shaped);
    return res.json({ success: true, count: shaped.length, upserted, data: shaped });
  } catch (e) {
    console.error("apiGetTeamsByLeague:", e?.response?.data || e.message);
    return res
      .status(500)
      .json({ success: false, error: e.message, details: e?.response?.data });
  }
};

// GET /api/sgo/db/events
const apiGetEventsFromDB = async (req, res) => {
  try {
    const { leagueID, sportID, finalized, dateFrom, dateTo, limit = 100 } =
      req.query;

    const q = {};
    if (leagueID) q.leagueID = leagueID;
    if (sportID) q.sportID = sportID;
    if (finalized !== undefined) q["status.finalized"] = parseBool(finalized);

    if (dateFrom || dateTo) {
      q["status.startsAt"] = {};
      if (dateFrom) q["status.startsAt"]["$gte"] = new Date(dateFrom);
      if (dateTo) q["status.startsAt"]["$lte"] = new Date(dateTo);
    }

    const rows = await Event.find(q)
      .sort({ "status.startsAt": 1 })
      .limit(Number(limit));

    return res.json({ success: true, count: rows.length, data: rows });
  } catch (e) {
    console.error("apiGetEventsFromDB:", e.message);
    return res.status(500).json({ success: false, error: e.message });
  }
};

// DELETE /api/sgo/db/events/older-than
const apiDeleteOldEvents = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res
        .status(400)
        .json({ success: false, error: "date (YYYY-MM-DD or ISO) is required." });
    }
    const cutoff = new Date(date);
    const r = await Event.deleteMany({ "status.startsAt": { $lt: cutoff } });
    return res.json({ success: true, deleted: r?.deletedCount || 0 });
  } catch (e) {
    console.error("apiDeleteOldEvents:", e.message);
    return res.status(500).json({ success: false, error: e.message });
  }
};

module.exports = {
  apiGetSports,              // <-- ADDED export
  apiGetEvents,
  apiGetEventsByIDs,
  apiSyncUpcomingToMongo,
  apiGetTeamsByLeague,
  apiGetEventsFromDB,
  apiDeleteOldEvents,
};
