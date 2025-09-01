// src/store.js

import { createStore, combineReducers, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import { composeWithDevTools } from 'redux-devtools-extension';

/* -------------------------------- Users ---------------------------------- */
import { userReducer, allUsersReducer } from '../reducers/userReducers';

/* ------------------------------- Other domains --------------------------- */
// ✅ Renamed import: use matchoddsReducer (aggregated/compat slice)
// Modular Match & Odds slices
import {
  matchoddsReducer,
  matchProviderEventTypesReducer,
  matchProviderCompetitionsReducer,
  matchListReducer,
  matchDetailsReducer,
  liveOddsReducer,
  matchFlagsUpdateReducer,
  adminOddsReducer,
  userOddsReducer,
  userUpdateOddsHistoryReducer,
  userMatchOddsInvestmentReducer,
  userInvestmentReducer,
  adminInvestmentReducer,
  manageUserInvestmentReducer,
  scoreboardReducer,
  layingLatestReducer,
  layingHistoryReducer,
  liveMatchesSummaryReducer,
  matchReducer,
} from '../reducers/matchAndOddsReducers';

import { planListReducer, planReducer } from '../reducers/planReducer';
import { transactionReducer } from '../reducers/transactionReducer';
import { coinReducer } from '../reducers/coinReducer';

/* --------------------------------- Videos -------------------------------- */
import {
  videoUploadReducer,
  audioGenerateReducer,
  getVideoReducer,
  getAllVideosReducer,
  videoUpdateReducer,
  videoDeleteReducer,
} from '../reducers/videoReducers';

/* --------------------------------- Offers -------------------------------- */
import {
  offerListReducer,
  offerCreateReducer,
  offerUpdateReducer,
  offerDeleteReducer,
} from '../reducers/offerReducer';

/* ------------------------------- SGO (UI) -------------------------------- */
import {
  sgoUiSportsReducer,
  sgoUiEventsGroupedReducer,
  sgoUiEventsBySportReducer,
  sgoUiEventDetailReducer,
} from '../reducers/sgoUiReducers';

/* ============================== Root Reducer ============================= */
const rootReducer = combineReducers({
  /* Users */
  allUsers: allUsersReducer,
  user: userReducer,

  /* Other domain reducers */
  coin: coinReducer,
  planList: planListReducer,
  planDetails: planReducer,
  transaction: transactionReducer,

  /* Back-compat / Aggregated match slice for the UI (state.match.*) */
  match: matchoddsReducer,
matchs:matchReducer,
  /* -------------------- Match & Odds (modular slices) -------------------- */
  matchProviderEventTypes: matchProviderEventTypesReducer,
  matchProviderCompetitions: matchProviderCompetitionsReducer,
  matchList: matchListReducer,
  matchDetails: matchDetailsReducer,
  liveOdds: liveOddsReducer,
  matchFlagsUpdate: matchFlagsUpdateReducer,
  adminOdds: adminOddsReducer,
  userOdds: userOddsReducer,
  userUpdateOddsHistory: userUpdateOddsHistoryReducer,
  userMatchOddsInvestment: userMatchOddsInvestmentReducer,
  userInvestment: userInvestmentReducer,
  adminInvestment: adminInvestmentReducer,
  manageUserInvestment: manageUserInvestmentReducer,
  scoreboard: scoreboardReducer,
  layingLatest: layingLatestReducer,
  layingHistory: layingHistoryReducer,
liveMatchesSummary:liveMatchesSummaryReducer ,
  /* Offers */
  offerList: offerListReducer,
  offerCreate: offerCreateReducer,
  offerUpdate: offerUpdateReducer,
  offerDelete: offerDeleteReducer,

  /* Videos */
  videoUpload: videoUploadReducer,
  audioGenerate: audioGenerateReducer,
  getVideo: getVideoReducer,
  getAllVideos: getAllVideosReducer,
  videoUpdate: videoUpdateReducer,
  videoDelete: videoDeleteReducer,

  /* SGO UI */
  sgoUiSports: sgoUiSportsReducer,
  sgoUiEventsGrouped: sgoUiEventsGroupedReducer,
  sgoUiEventsBySport: sgoUiEventsBySportReducer,
  sgoUiEventDetail: sgoUiEventDetailReducer,
});

/* ============================ Initial State ============================== */
const initialState = {};

/* ============================== Middleware =============================== */
const middleware = [thunk];

/* ================================ Store ================================== */
const store = createStore(
  rootReducer,
  initialState,
  composeWithDevTools(applyMiddleware(...middleware))
);

export default store;
