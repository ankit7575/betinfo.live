// src/reducers/matchReducer.js

import {
  /* Provider */
  PROVIDER_LIST_EVENT_TYPES_REQUEST,
  PROVIDER_LIST_EVENT_TYPES_SUCCESS,
  PROVIDER_LIST_EVENT_TYPES_FAIL,
  PROVIDER_GET_COMPETITIONS_REQUEST,
  PROVIDER_GET_COMPETITIONS_SUCCESS,
  PROVIDER_GET_COMPETITIONS_FAIL,

  /* Listings */
  LIST_MATCHES_REQUEST,
  LIST_MATCHES_SUCCESS,
  LIST_MATCHES_FAIL,

  /* NEW: Live matches summary across all sports */
  LIST_ALL_LIVE_MATCHES_REQUEST,
  LIST_ALL_LIVE_MATCHES_SUCCESS,
  LIST_ALL_LIVE_MATCHES_FAIL,

  SPORT_MATCHES_REQUEST,
  SPORT_MATCHES_SUCCESS,
  SPORT_MATCHES_FAIL,
  TENNIS_MATCHES_REQUEST,
  TENNIS_MATCHES_SUCCESS,
  TENNIS_MATCHES_FAIL,
  SOCCER_MATCHES_REQUEST,
  SOCCER_MATCHES_SUCCESS,
  SOCCER_MATCHES_FAIL,

  /* Single match */
  MATCH_DETAILS_REQUEST,
  MATCH_DETAILS_SUCCESS,
  MATCH_DETAILS_FAIL,

  /* Live odds */
  LIVE_ODDS_SUBSCRIBE_REQUEST,
  LIVE_ODDS_SUBSCRIBE_SUCCESS,
  LIVE_ODDS_SUBSCRIBE_FAIL,
  LIVE_ODDS_MESSAGE,
  LIVE_ODDS_UNSUBSCRIBE,

  /* Admin flags */
  MATCH_UPDATE_SELECTED_REQUEST,
  MATCH_UPDATE_SELECTED_SUCCESS,
  MATCH_UPDATE_SELECTED_FAIL,
  MATCH_UPDATE_ADMIN_STATUS_REQUEST,
  MATCH_UPDATE_ADMIN_STATUS_SUCCESS,
  MATCH_UPDATE_ADMIN_STATUS_FAIL,

  /* Admin odds */
  ADMIN_ADD_ODDS_REQUEST,
  ADMIN_ADD_ODDS_SUCCESS,
  ADMIN_ADD_ODDS_FAIL,
  ADMIN_AUTO_CALC_ODDS_REQUEST,
  ADMIN_AUTO_CALC_ODDS_SUCCESS,
  ADMIN_AUTO_CALC_ODDS_FAIL,

  /* User odds / history */
  USER_ADD_ODDS_REQUEST,
  USER_ADD_ODDS_SUCCESS,
  USER_ADD_ODDS_FAIL,
  USER_GET_ODDS_INVESTMENT_REQUEST,
  USER_GET_ODDS_INVESTMENT_SUCCESS,
  USER_GET_ODDS_INVESTMENT_FAIL,
  USER_UPDATE_ODDS_HISTORY_REQUEST,
  USER_UPDATE_ODDS_HISTORY_SUCCESS,
  USER_UPDATE_ODDS_HISTORY_FAIL,

  /* Investments */
  USER_ADD_INVESTMENT_REQUEST,
  USER_ADD_INVESTMENT_SUCCESS,
  USER_ADD_INVESTMENT_FAIL,
  ADMIN_ADD_INVESTMENT_REQUEST,
  ADMIN_ADD_INVESTMENT_SUCCESS,
  ADMIN_ADD_INVESTMENT_FAIL,
  MANAGE_USER_INVESTMENT_REQUEST,
  MANAGE_USER_INVESTMENT_SUCCESS,
  MANAGE_USER_INVESTMENT_FAIL,

  /* Scoreboard + laying views */
  SCOREBOARD_REQUEST,
  SCOREBOARD_SUCCESS,
  SCOREBOARD_FAIL,
  ADMIN_LAYING_LATEST_REQUEST,
  ADMIN_LAYING_LATEST_SUCCESS,
  ADMIN_LAYING_LATEST_FAIL,
  ADMIN_LAYING_HISTORY_REQUEST,
  ADMIN_LAYING_HISTORY_SUCCESS,
  ADMIN_LAYING_HISTORY_FAIL,
  GET_BETFAIR_ODDS_FOR_RUNNER_REQUEST,
  GET_BETFAIR_ODDS_FOR_RUNNER_SUCCESS,
  GET_BETFAIR_ODDS_FOR_RUNNER_FAIL,
  /* Misc */
  MATCH_CLEAR_ERRORS,
} from '../constants/matchAndOddsConstants';

// ⬇️ You asked to import these from actions; keeping exactly as you requested.
// If you later move them to your constants file, update this import accordingly.

/* ---------- helpers ---------- */
const arr = (p) =>
  Array.isArray(p?.data) ? p.data :
  Array.isArray(p?.rows) ? p.rows :
  Array.isArray(p) ? p : [];

// Unwrap backend payloads that are either {success, message, data} or plain data
const unwrap = (payload) => {
  if (!payload) return null;
  const p = payload?.data !== undefined ? payload.data : payload;
  return p?.data !== undefined ? p.data : p; // double-guard if action already passes { data }
};

// Normalize the /du/betfair-odds payload into {marketId, marketName, runners}
const normalizeMarketTick = (payload) => {
  if (!payload) return { marketId: null, marketName: null, runners: [] };
  const marketId   = payload.marketId ?? payload?.marketData?.marketId ?? null;
  const marketName = payload.marketName ?? payload?.marketData?.marketName ?? null;
  const runners    = Array.isArray(payload?.runners)
    ? payload.runners
    : Array.isArray(payload?.marketData?.runners)
      ? payload.marketData.runners
      : [];
  return { marketId, marketName, runners };
};

/* ───────────────── Provider: event types ───────────────── */
const initialProviderEventTypes = {
  rows: [],
  loading: false,
  error: null,
};

export const matchProviderEventTypesReducer = (state = initialProviderEventTypes, action) => {
  switch (action.type) {
    case PROVIDER_LIST_EVENT_TYPES_REQUEST:
      return { ...state, loading: true, error: null };
    case PROVIDER_LIST_EVENT_TYPES_SUCCESS:
      return { ...state, loading: false, rows: arr(action.payload) };
    case PROVIDER_LIST_EVENT_TYPES_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Provider: competitions ──────────────── */
const initialProviderCompetitions = {
  rows: [],
  loading: false,
  error: null,
};

export const matchProviderCompetitionsReducer = (state = initialProviderCompetitions, action) => {
  switch (action.type) {
    case PROVIDER_GET_COMPETITIONS_REQUEST:
      return { ...state, loading: true, error: null };
    case PROVIDER_GET_COMPETITIONS_SUCCESS:
      return { ...state, loading: false, rows: arr(action.payload) };
    case PROVIDER_GET_COMPETITIONS_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Live matches summary (optional slice) ──────────────────── */
const initialLiveMatchesSummary = {
  rows: [],
  tz: 'UTC',
  page: 1,
  count: 0,
  loading: false,
  error: null,
};

export const liveMatchesSummaryReducer = (state = initialLiveMatchesSummary, action) => {
  switch (action.type) {
    case LIST_ALL_LIVE_MATCHES_REQUEST:
      return { ...state, loading: true, error: null };
    case LIST_ALL_LIVE_MATCHES_SUCCESS: {
      const payload = action.payload || {};
      return {
        ...state,
        loading: false,
        rows: arr(payload),
        tz: payload?.tz ?? state.tz,
        page: payload?.page ?? 1,
        count: payload?.count ?? arr(payload).length,
        error: null,
      };
    }
    case LIST_ALL_LIVE_MATCHES_FAIL:
      return { ...state, loading: false, rows: [], error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Matches list (generic + per-sport + live summary) ─────── */
const initialMatchList = {
  items: [],
  meta: null,
  loading: false,
  error: null,
  loadingAllLiveMatches: false,
  allLiveMatches: [],
};

export const matchListReducer = (state = initialMatchList, action) => {
  switch (action.type) {
    case LIST_MATCHES_REQUEST:
    case SPORT_MATCHES_REQUEST:
    case TENNIS_MATCHES_REQUEST:
    case SOCCER_MATCHES_REQUEST:
      return { ...state, loading: true, error: null };

    case LIST_MATCHES_SUCCESS:
      return { ...state, loading: false, items: arr(action.payload), meta: action.payload?.meta || null };

    case SPORT_MATCHES_SUCCESS:
    case TENNIS_MATCHES_SUCCESS:
    case SOCCER_MATCHES_SUCCESS:
      return { ...state, loading: false, items: arr(action.payload) };

    case LIST_MATCHES_FAIL:
    case SPORT_MATCHES_FAIL:
    case TENNIS_MATCHES_FAIL:
    case SOCCER_MATCHES_FAIL:
      return { ...state, loading: false, items: [], error: action.payload };

    case LIST_ALL_LIVE_MATCHES_REQUEST:
      return { ...state, loadingAllLiveMatches: true, error: null };
    case LIST_ALL_LIVE_MATCHES_SUCCESS: {
      const payload = action.payload || {};
      return {
        ...state,
        loadingAllLiveMatches: false,
        allLiveMatches: payload, // keep full object {rows, tz, page, count}
        items: arr(payload),
        meta: { tz: payload?.tz, page: payload?.page, count: payload?.count },
      };
    }
    case LIST_ALL_LIVE_MATCHES_FAIL:
      return { ...state, loadingAllLiveMatches: false, allLiveMatches: [], error: action.payload };

    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

/* ───────────────── Single match (UNIFIED slice used by UI as `s.match`) ─── */
const initialMatchDetails = {
  loading: false,
  loadingMatch: false,
  loadingUserMatchOddsInvestment: false,
  item: null,
  userOddsAndInvestment: null,
  error: null,
};

export const matchDetailsReducer = (state = initialMatchDetails, action) => {
  switch (action.type) {
    case MATCH_DETAILS_REQUEST:
      return { ...state, loading: true, loadingMatch: true, error: null };

    case MATCH_DETAILS_SUCCESS: {
      const item = unwrap(action.payload) || null;
      return { ...state, loading: false, loadingMatch: false, item };
    }

    case MATCH_DETAILS_FAIL:
      return { ...state, loading: false, loadingMatch: false, item: null, error: action.payload };

    case USER_GET_ODDS_INVESTMENT_REQUEST:
      return { ...state, loadingUserMatchOddsInvestment: true, error: null };

    case USER_GET_ODDS_INVESTMENT_SUCCESS:
      return { ...state, loadingUserMatchOddsInvestment: false, userOddsAndInvestment: action.payload || null };

    case USER_GET_ODDS_INVESTMENT_FAIL:
      return { ...state, loadingUserMatchOddsInvestment: false, error: action.payload };

    // Keep live socket ticks in this slice too
    case LIVE_ODDS_MESSAGE: {
      const tick = action.payload;
      const eventId = tick?.eventId;
      const runners = tick?.odds?.runners;
      if (!eventId || !Array.isArray(runners) || !runners.length) return state;
      if (!state.item || String(state.item.eventId) !== String(eventId)) return state;
      return { ...state, item: { ...state.item, betfairOdds: runners } };
    }

    // ⬇️ NEW: when /du/betfair-odds/:id REST call succeeds, mirror runners into item.betfairOdds
    case GET_BETFAIR_ODDS_FOR_RUNNER_SUCCESS: {
      const { marketId, marketName, runners } = normalizeMarketTick(action.payload);
      if (!state.item) return state;
      return {
        ...state,
        item: {
          ...state.item,
          marketId: state.item.marketId || marketId || null,
          markets: Array.isArray(state.item.markets) ? state.item.markets : [],
          betfairOdds: Array.isArray(runners) ? runners : [],
          // optional: keep a flat mirror of the chosen market
          market: { marketId, marketName, runners },
        },
      };
    }

    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

/* ───────────────── Live odds (subscribe / ticks) ────────── */
const initialLiveOdds = {
  subscribing: false,
  subscribed: false,
  marketId: null,
  lastMessage: null,
  byEventId: {},
  loading: false,
  error: null,
};

export const liveOddsReducer = (state = initialLiveOdds, action) => {
  switch (action.type) {
    case LIVE_ODDS_SUBSCRIBE_REQUEST:
      return { ...state, loading: true, subscribing: true, error: null };
    case LIVE_ODDS_SUBSCRIBE_SUCCESS:
      return {
        ...state,
        loading: false,
        subscribing: false,
        subscribed: true,
        marketId: action.payload?.marketId ?? state.marketId ?? null,
        lastMessage: action.payload || null,
        error: null,
      };
    case LIVE_ODDS_SUBSCRIBE_FAIL:
      return { ...state, loading: false, subscribing: false, subscribed: false, error: action.payload };
    case LIVE_ODDS_MESSAGE: {
      const tick = action.payload;
      const eventId = tick?.eventId;
      const byEventId = { ...state.byEventId };
      if (eventId) byEventId[eventId] = tick;
      return { ...state, lastMessage: tick, byEventId };
    }
    case LIVE_ODDS_UNSUBSCRIBE:
      return { ...state, subscribing: false, subscribed: false };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Admin flags (selected/adminStatus) ───── */
const initialMatchFlagsUpdate = {
  loading: false,
  success: false,
  error: null,
};

export const matchFlagsUpdateReducer = (state = initialMatchFlagsUpdate, action) => {
  switch (action.type) {
    case MATCH_UPDATE_SELECTED_REQUEST:
    case MATCH_UPDATE_ADMIN_STATUS_REQUEST:
      return { ...state, loading: true, success: false, error: null };
    case MATCH_UPDATE_SELECTED_SUCCESS:
    case MATCH_UPDATE_ADMIN_STATUS_SUCCESS:
      return { ...state, loading: false, success: true };
    case MATCH_UPDATE_SELECTED_FAIL:
    case MATCH_UPDATE_ADMIN_STATUS_FAIL:
      return { ...state, loading: false, success: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null, success: false };
    default:
      return state;
  }
};

/* ───────────────── Admin odds (add / auto-calc) ─────────── */
const initialAdminOdds = {
  data: null,
  loading: false,
  error: null,
};

export const adminOddsReducer = (state = initialAdminOdds, action) => {
  switch (action.type) {
    case ADMIN_ADD_ODDS_REQUEST:
    case ADMIN_AUTO_CALC_ODDS_REQUEST:
      return { ...state, loading: true, error: null };
    case ADMIN_ADD_ODDS_SUCCESS:
    case ADMIN_AUTO_CALC_ODDS_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case ADMIN_ADD_ODDS_FAIL:
    case ADMIN_AUTO_CALC_ODDS_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── User odds (add) ──────────────────────── */
const initialUserOdds = {
  data: null,
  loading: false,
  error: null,
};

export const userOddsReducer = (state = initialUserOdds, action) => {
  switch (action.type) {
    case USER_ADD_ODDS_REQUEST:
      return { ...state, loading: true, error: null };
    case USER_ADD_ODDS_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case USER_ADD_ODDS_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ─────────────── User odds history update (optional) ────── */
const initialUserUpdateOddsHistory = {
  loading: false,
  success: false,
  error: null,
};

export const userUpdateOddsHistoryReducer = (state = initialUserUpdateOddsHistory, action) => {
  switch (action.type) {
    case USER_UPDATE_ODDS_HISTORY_REQUEST:
      return { ...state, loading: true, success: false, error: null };
    case USER_UPDATE_ODDS_HISTORY_SUCCESS:
      return { ...state, loading: false, success: true };
    case USER_UPDATE_ODDS_HISTORY_FAIL:
      return { ...state, loading: false, success: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null, success: false };
    default:
      return state;
  }
};

/* ─────────────── Combined payload: my odds + investment ─── */
const initialUserMatchOddsInvestment = {
  data: null,
  loading: false,
  error: null,
};

export const userMatchOddsInvestmentReducer = (state = initialUserMatchOddsInvestment, action) => {
  switch (action.type) {
    case USER_GET_ODDS_INVESTMENT_REQUEST:
      return { ...state, loading: true, error: null };
    case USER_GET_ODDS_INVESTMENT_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case USER_GET_ODDS_INVESTMENT_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Investments: user ────────────────────── */
const initialUserInvestment = {
  data: null,
  loading: false,
  error: null,
};

export const userInvestmentReducer = (state = initialUserInvestment, action) => {
  switch (action.type) {
    case USER_ADD_INVESTMENT_REQUEST:
      return { ...state, loading: true, error: null };
    case USER_ADD_INVESTMENT_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case USER_ADD_INVESTMENT_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Investments: admin ───────────────────── */
const initialAdminInvestment = {
  data: null,
  loading: false,
  error: null,
};

export const adminInvestmentReducer = (state = initialAdminInvestment, action) => {
  switch (action.type) {
    case ADMIN_ADD_INVESTMENT_REQUEST:
      return { ...state, loading: true, error: null };
    case ADMIN_ADD_INVESTMENT_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case ADMIN_ADD_INVESTMENT_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ─────────────── Manage user investment ─────────── */
const initialManageUserInvestment = {
  data: null,
  loading: false,
  error: null,
  success: false,
};

export const manageUserInvestmentReducer = (state = initialManageUserInvestment, action) => {
  switch (action.type) {
    case MANAGE_USER_INVESTMENT_REQUEST:
      return { ...state, loading: true, success: false, error: null };
    case MANAGE_USER_INVESTMENT_SUCCESS:
      return { ...state, loading: false, success: true, data: action.payload || null };
    case MANAGE_USER_INVESTMENT_FAIL:
      return { ...state, loading: false, success: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null, success: false };
    default:
      return state;
  }
};

/* ───────────────── Scoreboard ───────────────────────────── */
const initialScoreboard = {
  data: null,
  loading: false,
  error: null,
};

export const scoreboardReducer = (state = initialScoreboard, action) => {
  switch (action.type) {
    case SCOREBOARD_REQUEST:
      return { ...state, loading: true, error: null };
    case SCOREBOARD_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case SCOREBOARD_FAIL:
      return { ...state, loading: false, data: null, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Laying (latest) ──────────────────────── */
const initialLayingLatest = {
  data: null,
  loading: false,
  error: null,
};

export const layingLatestReducer = (state = initialLayingLatest, action) => {
  switch (action.type) {
    case ADMIN_LAYING_LATEST_REQUEST:
      return { ...state, loading: true, error: null };
    case ADMIN_LAYING_LATEST_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case ADMIN_LAYING_LATEST_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ───────────────── Laying (history) ─────────────────────── */
const initialLayingHistory = {
  data: null,
  loading: false,
  error: null,
};

export const layingHistoryReducer = (state = initialLayingHistory, action) => {
  switch (action.type) {
    case ADMIN_LAYING_HISTORY_REQUEST:
      return { ...state, loading: true, error: null };
    case ADMIN_LAYING_HISTORY_SUCCESS:
      return { ...state, loading: false, data: action.payload || null };
    case ADMIN_LAYING_HISTORY_FAIL:
      return { ...state, loading: false, error: action.payload };
    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

/* ──────────────────────────────────────────────────────────
   BACKWARD-COMP “matchodds” SLICE (lists & provider UIs)
   ────────────────────────────────────────────────────────── */
const initialMatchUi = {
  loadingMatches: false,
  matches: [],
  loadingSportMatches: false,
  sportMatches: [],
  loadingProviderEventTypes: false,
  providerEventTypes: [],
  loadingProviderCompetitions: false,
  providerCompetitions: [],
  loadingAllLiveMatches: false,
  allLiveMatches: [],
  error: null,
};

export const matchoddsReducer = (state = initialMatchUi, action) => {
  switch (action.type) {
    /* Provider: sports */
    case PROVIDER_LIST_EVENT_TYPES_REQUEST:
      return { ...state, loadingProviderEventTypes: true, error: null };
    case PROVIDER_LIST_EVENT_TYPES_SUCCESS:
      return { ...state, loadingProviderEventTypes: false, providerEventTypes: arr(action.payload) };
    case PROVIDER_LIST_EVENT_TYPES_FAIL:
      return { ...state, loadingProviderEventTypes: false, error: action.payload };

    /* Provider: competitions */
    case PROVIDER_GET_COMPETITIONS_REQUEST:
      return { ...state, loadingProviderCompetitions: true, error: null };
    case PROVIDER_GET_COMPETITIONS_SUCCESS:
      return { ...state, loadingProviderCompetitions: false, providerCompetitions: arr(action.payload) };
    case PROVIDER_GET_COMPETITIONS_FAIL:
      return { ...state, loadingProviderCompetitions: false, error: action.payload };

    /* Listings (generic) */
    case LIST_MATCHES_REQUEST:
      return { ...state, loadingMatches: true, error: null };
    case LIST_MATCHES_SUCCESS:
      return { ...state, loadingMatches: false, matches: arr(action.payload) };
    case LIST_MATCHES_FAIL:
      return { ...state, loadingMatches: false, matches: [], error: action.payload };

    /* Per-sport */
    case SPORT_MATCHES_REQUEST:
      return { ...state, loadingSportMatches: true, error: null };
    case SPORT_MATCHES_SUCCESS:
      return { ...state, loadingSportMatches: false, sportMatches: arr(action.payload) };
    case SPORT_MATCHES_FAIL:
      return { ...state, loadingSportMatches: false, sportMatches: [], error: action.payload };

    /* legacy tennis/soccer -> matches */
    case TENNIS_MATCHES_REQUEST:
    case SOCCER_MATCHES_REQUEST:
      return { ...state, loadingMatches: true, error: null };
    case TENNIS_MATCHES_SUCCESS:
    case SOCCER_MATCHES_SUCCESS:
      return { ...state, loadingMatches: false, matches: arr(action.payload) };
    case TENNIS_MATCHES_FAIL:
    case SOCCER_MATCHES_FAIL:
      return { ...state, loadingMatches: false, matches: [], error: action.payload };

    /* NEW: All live matches summary */
    case LIST_ALL_LIVE_MATCHES_REQUEST:
      return { ...state, loadingAllLiveMatches: true, error: null };
    case LIST_ALL_LIVE_MATCHES_SUCCESS:
      return { ...state, loadingAllLiveMatches: false, allLiveMatches: action.payload };
    case LIST_ALL_LIVE_MATCHES_FAIL:
      return { ...state, loadingAllLiveMatches: false, allLiveMatches: [], error: action.payload };

    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

/* ──────────────────────────────────────────────────────────
   NEW: Standalone slice for GET_BETFAIR_ODDS_FOR_RUNNER_*.
   Mount this in your root reducer under any key (e.g. `betfairOdds`),
   OR mount as `match` if your UI expects state.match.* (your call).
   ────────────────────────────────────────────────────────── */
const initialOddsFetch = {
  loading: false,
  match: null,
  lastOdds: null, // normalized: {marketId, marketName, runners}
  market: null,   // legacy-friendly: {marketId, marketName, runners}
  error: null,
};

export const matchReducer = (state = initialOddsFetch, action) => {
  switch (action.type) {
    case GET_BETFAIR_ODDS_FOR_RUNNER_REQUEST:
      return { ...state, loading: true, error: null };

    case GET_BETFAIR_ODDS_FOR_RUNNER_SUCCESS: {
      const norm = normalizeMarketTick(action.payload);
      return {
        ...state,
        loading: false,
        lastOdds: norm,
        market: norm,   // keep both for convenience
        // optional: mirror the bare odds as "match" to align with your selector shape
        match: { matchRunners: [], betfairOdds: norm.runners, marketId: norm.marketId, marketName: norm.marketName },
        error: null,
      };
    }

    case GET_BETFAIR_ODDS_FOR_RUNNER_FAIL:
      return { ...state, loading: false, error: action.payload };

    case MATCH_CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};
