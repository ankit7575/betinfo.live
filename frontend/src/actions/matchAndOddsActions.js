// src/actions/matchActions.js
import axios from 'axios';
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

  /* NEW: Live summary */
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

  /* Betfair odds (new) */
  GET_BETFAIR_ODDS_FOR_RUNNER_REQUEST,
  GET_BETFAIR_ODDS_FOR_RUNNER_SUCCESS,
  GET_BETFAIR_ODDS_FOR_RUNNER_FAIL,

  /* Misc */
  MATCH_CLEAR_ERRORS,
} from '../constants/matchAndOddsConstants';

/* -------------------------------------------------------------------------- */
/*                                   Config                                   */
/* -------------------------------------------------------------------------- */

const API_BASE =
  process.env.REACT_APP_DU_API_BASE ||
  'https://backend.betinfo.live/api/v1/du';

const getToken = () => localStorage.getItem('accessToken');

const getAuthConfig = (extra = {}) => ({
  withCredentials: true,
  headers: {
    Authorization: getToken() ? `Bearer ${getToken()}` : '',
    'Content-Type': 'application/json',
  },
  ...extra,
});

const getErr = (e) =>
  e?.response?.data?.message || e?.message || 'Something went wrong';

const buildQS = (params = {}) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) =>
      Array.isArray(v)
        ? v.map((x) => `${encodeURIComponent(k)}=${encodeURIComponent(x)}`).join('&')
        : `${encodeURIComponent(k)}=${encodeURIComponent(v)}`
    )
    .join('&');

/* Helper to normalize /betfair-odds/:eventId responses */
const normalizeDuOddsResponse = (data, eventId) => {
  // Expected shapes you shared:
  // { success, message, marketId, marketName, marketData: { marketId, marketName, runners: [...] } }
  // Sometimes the first call only contains { success, message } (stream trigger)
  const marketData = data?.marketData || data?.data?.marketData || null;

  const runners =
    marketData?.runners ??
    data?.odds?.runners ??
    data?.runners ??
    [];

  const marketId =
    data?.marketId ??
    marketData?.marketId ??
    null;

  const marketName =
    data?.marketName ??
    marketData?.marketName ??
    null;

  return {
    eventId: String(eventId),
    marketId,
    marketName,
    runners: Array.isArray(runners) ? runners : [],
    message: data?.message || '',
    raw: data, // for debugging if needed
  };
};

/* -------------------------------------------------------------------------- */
/*                            Provider passthroughs                            */
/* -------------------------------------------------------------------------- */

export const providerListEventTypes = ({ sync } = {}) => async (dispatch) => {
  try {
    dispatch({ type: PROVIDER_LIST_EVENT_TYPES_REQUEST });
    const { data } = await axios.get(
      `${API_BASE}/provider/listEventTypes${sync ? `?sync=1` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: PROVIDER_LIST_EVENT_TYPES_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: PROVIDER_LIST_EVENT_TYPES_FAIL, payload: getErr(e) });
  }
};

export const providerGetCompetitions = ({ sportId, sync } = {}) => async (dispatch) => {
  try {
    dispatch({ type: PROVIDER_GET_COMPETITIONS_REQUEST });
    const qs = buildQS({ sportId, sync: sync ? 1 : undefined });
    const { data } = await axios.get(
      `${API_BASE}/provider/getCompetitions?${qs}`,
      getAuthConfig()
    );
    dispatch({ type: PROVIDER_GET_COMPETITIONS_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: PROVIDER_GET_COMPETITIONS_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                   Listings                                  */
/* -------------------------------------------------------------------------- */

export const listMatches = (filters = {}) => async (dispatch) => {
  try {
    dispatch({ type: LIST_MATCHES_REQUEST });
    const qs = buildQS(filters);
    const { data } = await axios.get(
      `${API_BASE}/matches${qs ? `?${qs}` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: LIST_MATCHES_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: LIST_MATCHES_FAIL, payload: getErr(e) });
  }
};

export const listAllLiveMatches = (params = {}) => async (dispatch) => {
  try {
    dispatch({ type: LIST_ALL_LIVE_MATCHES_REQUEST });
    const qs = buildQS(params);
    const { data } = await axios.get(
      `${API_BASE}/matches/live/summary${qs ? `?${qs}` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: LIST_ALL_LIVE_MATCHES_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: LIST_ALL_LIVE_MATCHES_FAIL, payload: getErr(e) });
  }
};

export const getSportMatches = (sportId, caps = {}) => async (dispatch) => {
  try {
    dispatch({ type: SPORT_MATCHES_REQUEST });
    const qs = buildQS(caps);
    const { data } = await axios.get(
      `${API_BASE}/matches/${sportId}${qs ? `?${qs}` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: SPORT_MATCHES_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: SPORT_MATCHES_FAIL, payload: getErr(e) });
  }
};

export const getTennisMatches = (caps = {}) => async (dispatch) => {
  try {
    dispatch({ type: TENNIS_MATCHES_REQUEST });
    const qs = buildQS(caps);
    const { data } = await axios.get(
      `${API_BASE}/matches/2${qs ? `?${qs}` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: TENNIS_MATCHES_SUCCESS, payload: data?.data || [] });
  } catch (e) {
    dispatch({ type: TENNIS_MATCHES_FAIL, payload: getErr(e) });
  }
};

export const getSoccerMatches = (caps = {}) => async (dispatch) => {
  try {
    dispatch({ type: SOCCER_MATCHES_REQUEST });
    const qs = buildQS(caps);
    const { data } = await axios.get(
      `${API_BASE}/matches/1${qs ? `?${qs}` : ''}`,
      getAuthConfig()
    );
    dispatch({ type: SOCCER_MATCHES_SUCCESS, payload: data?.data || [] });
  } catch (e) {
    dispatch({ type: SOCCER_MATCHES_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                 Single match                                */
/* -------------------------------------------------------------------------- */

export const getMatchById = (eventId, { userId } = {}) => async (dispatch) => {
  try {
    dispatch({ type: MATCH_DETAILS_REQUEST });
    const { data } = await axios.get(
      `${API_BASE}/match/${eventId}`,
      getAuthConfig({ params: { userId } })
    );
    // backend returns { success, message, data: { ...match } }
    dispatch({ type: MATCH_DETAILS_SUCCESS, payload: data?.data || null });
  } catch (e) {
    dispatch({ type: MATCH_DETAILS_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                 Live odds                                   */
/* -------------------------------------------------------------------------- */

export const getBetfairOddsForRunner = (eventId, userId) => async (dispatch) => {
  dispatch({ type: GET_BETFAIR_ODDS_FOR_RUNNER_REQUEST });
  try {
    // Trigger backend stream + try to get an initial snapshot
    const { data } = await axios.get(
      `${API_BASE}/betfair-odds/${eventId}`,
      getAuthConfig({ params: userId ? { userId: String(userId) } : {} })
    );

    // ✅ Normalize to a stable shape for reducers/components
    const normalized = normalizeDuOddsResponse(data, eventId);

    dispatch({
      type: GET_BETFAIR_ODDS_FOR_RUNNER_SUCCESS,
      payload: normalized,
    });

    // Let the component seed its local state immediately
    return { payload: normalized };
  } catch (err) {
    dispatch({
      type: GET_BETFAIR_ODDS_FOR_RUNNER_FAIL,
      payload: getErr(err),
    });
    return null;
  }
};

export const liveOddsMessage = (tick) => (dispatch) =>
  dispatch({ type: LIVE_ODDS_MESSAGE, payload: tick });

export const unsubscribeLiveOdds = () => (dispatch) =>
  dispatch({ type: LIVE_ODDS_UNSUBSCRIBE });

/* -------------------------------------------------------------------------- */
/*                                 Admin flags                                 */
/* -------------------------------------------------------------------------- */

export const updateMatchSelectedStatus = ({ eventId, selected }) => async (dispatch) => {
  try {
    dispatch({ type: MATCH_UPDATE_SELECTED_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/update-selected`,
      { eventId, selected },
      getAuthConfig()
    );
    dispatch({ type: MATCH_UPDATE_SELECTED_SUCCESS, payload: data?.data || null });
  } catch (e) {
    dispatch({ type: MATCH_UPDATE_SELECTED_FAIL, payload: getErr(e) });
  }
};

export const updateMatchAdminStatus = ({ eventId, adminStatus }) => async (dispatch) => {
  try {
    dispatch({ type: MATCH_UPDATE_ADMIN_STATUS_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/update-admin-status`,
      { eventId, adminStatus },
      getAuthConfig()
    );
    dispatch({ type: MATCH_UPDATE_ADMIN_STATUS_SUCCESS, payload: data?.data || null });
  } catch (e) {
    dispatch({ type: MATCH_UPDATE_ADMIN_STATUS_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                   Odds                                      */
/* -------------------------------------------------------------------------- */

export const addAdminBetfairOdds = (eventId, selectionId, body) => async (dispatch) => {
  try {
    dispatch({ type: ADMIN_ADD_ODDS_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/admin/match/${eventId}/runner/${selectionId}/odds`,
      body,
      getAuthConfig()
    );
    dispatch({ type: ADMIN_ADD_ODDS_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: ADMIN_ADD_ODDS_FAIL, payload: getErr(e) });
  }
};

export const addUserBetfairOdds = (userId, eventId, selectionId, body) => async (dispatch) => {
  try {
    dispatch({ type: USER_ADD_ODDS_REQUEST });

    const { data } = await axios.post(
      `${API_BASE}/user/${userId}/match/${eventId}/runner/${selectionId}/odds`,
      body,
      getAuthConfig()
    );

    dispatch({ type: USER_ADD_ODDS_SUCCESS, payload: data });

    // ⭐ return so callers (components) can update UI immediately
    return data;
  } catch (e) {
    const err = getErr(e);
    dispatch({ type: USER_ADD_ODDS_FAIL, payload: err });
    // ⭐ bubble up so component can roll back optimistic row
    throw err;
  }
};

export const getUserMatchOddsAndInvestment = (eventId) => async (dispatch) => {
  try {
    dispatch({ type: USER_GET_ODDS_INVESTMENT_REQUEST });
    const { data } = await axios.get(
      `${API_BASE}/match/${eventId}/my-odds`,
      getAuthConfig()
    );
    dispatch({ type: USER_GET_ODDS_INVESTMENT_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: USER_GET_ODDS_INVESTMENT_FAIL, payload: getErr(e) });
  }
};

export const updateUserOddsWithHistory = (eventId, payload) => async (dispatch) => {
  try {
    dispatch({ type: USER_UPDATE_ODDS_HISTORY_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/match/${eventId}/my-odds`,
      payload,
      getAuthConfig()
    );
    dispatch({ type: USER_UPDATE_ODDS_HISTORY_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: USER_UPDATE_ODDS_HISTORY_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                 Investments                                 */
/* -------------------------------------------------------------------------- */

export const userAddInvestment = (eventId, amount) => async (dispatch) => {
  try {
    dispatch({ type: USER_ADD_INVESTMENT_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/match/${eventId}/user/investment`,
      { amount },
      getAuthConfig()
    );
    dispatch({ type: USER_ADD_INVESTMENT_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: USER_ADD_INVESTMENT_FAIL, payload: getErr(e) });
  }
};

export const adminAddInvestment = (eventId, amount) => async (dispatch) => {
  try {
    dispatch({ type: ADMIN_ADD_INVESTMENT_REQUEST });
    const { data } = await axios.post(
      `${API_BASE}/match/${eventId}/admin/investment`,
      { amount },
      getAuthConfig()
    );
    dispatch({ type: ADMIN_ADD_INVESTMENT_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: ADMIN_ADD_INVESTMENT_FAIL, payload: getErr(e) });
  }
};

export const manageUserInvestment = (amount) => async (dispatch) => {
  try {
    dispatch({ type: MANAGE_USER_INVESTMENT_REQUEST });
    const { data } = await axios.put(
      `${API_BASE}/user/investment`,
      { amount },
      getAuthConfig()
    );
    dispatch({ type: MANAGE_USER_INVESTMENT_SUCCESS, payload: data });
  } catch (e) {
    dispatch({ type: MANAGE_USER_INVESTMENT_FAIL, payload: getErr(e) });
  }
};

/* -------------------------------------------------------------------------- */
/*                                   Misc                                      */
/* -------------------------------------------------------------------------- */

export const clearMatchErrors = () => (dispatch) =>
  dispatch({ type: MATCH_CLEAR_ERRORS });
