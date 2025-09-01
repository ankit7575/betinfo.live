// routes/matchRoutes.js  (add these lines to the file you already have)
const express = require('express');
const router = express.Router();
const { isAuthenticatedUser, authorizeRoles } = require('../middleware/auth');

const {
  // NEW provider passthroughs
  providerListEventTypes,
  providerGetCompetitions,

  // existing…
  updateMatchSelectedStatus,
  updateMatchAdminStatus,
  getMatches,
  listMatches,
  getMatchById,
  getBetfairOddsForRunner,
  getUserMatchOddsAndInvestment,
  userAddInvestment,
  adminAddInvestment,
  addAdminBetfairOdds,
  addUserBetfairOdds,
  getSomething,
  manageUserInvestment,
  listAllLiveMatches,
} = require('../controller/matchAndOddsController');

// find sportId
router.get('/provider/listEventTypes', providerListEventTypes); // ?sync=1 optional

// find competitionId (by sport)
router.get('/provider/getCompetitions', providerGetCompetitions); // ?sportId=1&sync=1 optional

// list matches from DB across all sports with filters
router.get('/matches', listMatches); // ?sportId=1,4&competitionId=10699940&selected=true&from=2025-01-01&to=2025-12-31&page=1&limit=50
router.get('/matches/live/summary', listAllLiveMatches);
// keep your existing endpoints…
router.get('/matches/:sportId', getMatches);
router.get('/betfair-odds/:eventId', getBetfairOddsForRunner);
router.get('/match/:eventId', isAuthenticatedUser, getMatchById);
router.post('/update-selected', updateMatchSelectedStatus);
router.post('/update-admin-status', updateMatchAdminStatus);
router.post('/admin/match/:eventId/runner/:selectionId/odds', isAuthenticatedUser, authorizeRoles('admin'), addAdminBetfairOdds);
router.post('/user/:userId/match/:eventId/runner/:selectionId/odds', isAuthenticatedUser, addUserBetfairOdds);
router.get('/match/:eventId/my-odds', isAuthenticatedUser, getUserMatchOddsAndInvestment);
router.post('/match/:eventId/user/investment', isAuthenticatedUser, userAddInvestment);
router.post('/match/:eventId/admin/investment', isAuthenticatedUser, authorizeRoles('admin'), adminAddInvestment);
router.put('/user/investment', isAuthenticatedUser, manageUserInvestment);
router.get('/test-socket', getSomething);

module.exports = router;
