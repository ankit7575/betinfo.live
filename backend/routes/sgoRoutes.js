// routes/sgoUiRoutes.js
// Routes for UI-friendly SGO endpoints

const express = require("express");
const {
  uiListSports,           // GET  /api/sgo/ui/sports
  uiListAllEventsGrouped, // GET  /api/sgo/ui/events
  uiListEventsBySport,    // GET  /api/sgo/ui/sports/:sportID/events
  uiGetEventDetail,       // GET  /api/sgo/ui/events/:eventID
    uiListEventsBySportName, // ← new
} = require("../controller/sgoUiController");

const router = express.Router();

/**
 * List (and filter) sports
 * Query: ?q=crick  (optional, case-insensitive contains filter)
 */
router.get("/sports", uiListSports);

/**
 * List events grouped by sport (or one sport if ?sport=Cricket / CRICKET)
 * Query:
 *  - sport?=Cricket | CRICKET
 *  - startsAfter?, startsBefore? (ISO; defaults now → now+3d)
 *  - finalized?=true/false
 *  - leagueID?=NBA,MLS,...
 *  - oddID?/oddIDs?, includeOpposingOdds?/includeOpposingOddIDs?
 */
router.get("/events", uiListAllEventsGrouped);

/**
 * List events for a single sport (sportID or human name)
 * Path: /sports/:sportID/events  e.g. /sports/CRICKET/events or /sports/Cricket/events
 * Query: same as above (startsAfter/Before, finalized, leagueID, oddIDs...)
 */
router.get("/sports/:sportID/events", uiListEventsBySport);
// NEW: explicit human-name route
router.get("/sports/name/:sportName/events", uiListEventsBySportName);
/**
 * Single event detail (odds grouped, status, teams)
 * Path: /events/:eventID
 * Query: oddID?/oddIDs?, includeOpposingOdds?/includeOpposingOddIDs?
 */
router.get("/events/:eventID", uiGetEventDetail);

module.exports = router;
