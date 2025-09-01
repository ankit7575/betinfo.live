// src/actions/sgoUiActions.js

import axios from "axios";
import {
  // SPORTS
  SGO_UI_SPORTS_REQUEST,
  SGO_UI_SPORTS_SUCCESS,
  SGO_UI_SPORTS_FAIL,

  // EVENTS (ALL / GROUPED)
  SGO_UI_EVENTS_GROUPED_REQUEST,
  SGO_UI_EVENTS_GROUPED_SUCCESS,
  SGO_UI_EVENTS_GROUPED_FAIL,

  // EVENTS (BY SPORT ID/Code)
  SGO_UI_EVENTS_BY_SPORT_REQUEST,
  SGO_UI_EVENTS_BY_SPORT_SUCCESS,
  SGO_UI_EVENTS_BY_SPORT_FAIL,

  // EVENTS (BY SPORT NAME)
  SGO_UI_EVENTS_BY_SPORT_NAME_REQUEST,
  SGO_UI_EVENTS_BY_SPORT_NAME_SUCCESS,
  SGO_UI_EVENTS_BY_SPORT_NAME_FAIL,

  // EVENT DETAIL
  SGO_UI_EVENT_DETAIL_REQUEST,
  SGO_UI_EVENT_DETAIL_SUCCESS,
  SGO_UI_EVENT_DETAIL_FAIL,

  // CLEAR
  SGO_UI_CLEAR_ERRORS,
} from "../constants/sgoUiConstants";

// ---------------------------------------------
// Base URL (no trailing slash)
// Example: REACT_APP_API_URL=http://localhost:4000/api/v1
// -> Final endpoints: /api/v1/sgo/...
// ---------------------------------------------
const API_URL = process.env.REACT_APP_API_URL?.replace(/\/+$/, "") || "";
const UI_BASE = `${API_URL}/sgo`;

// ---------------------------------------------
// Auth helpers
// ---------------------------------------------
const getToken = () => localStorage.getItem("accessToken");

const getAuthConfig = () => {
  const token = getToken();
  return {
    withCredentials: true,
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    },
  };
};

// ---------------------------------------------
// Utils
// ---------------------------------------------
const getErrorMessage = (err) =>
  err?.response?.data?.error ||
  err?.response?.data?.message ||
  err?.message ||
  "An unexpected error occurred";

// ======================= CLEAR ERRORS =======================
export const sgoUiClearErrors = () => (dispatch) =>
  dispatch({ type: SGO_UI_CLEAR_ERRORS });

// ======================== SPORTS LIST ========================
// GET /api/v1/sgo/sports
export const sgoUiListSports = () => async (dispatch) => {
  try {
    dispatch({ type: SGO_UI_SPORTS_REQUEST });

    const { data } = await axios.get(`${UI_BASE}/sports`, getAuthConfig());

    dispatch({
      type: SGO_UI_SPORTS_SUCCESS,
      payload: data?.data || [],
    });
    return data;
  } catch (err) {
    dispatch({ type: SGO_UI_SPORTS_FAIL, payload: getErrorMessage(err) });
    throw err;
  }
};

// ============== EVENTS: ALL / GROUPED BY SPORT ==============
// GET /api/v1/sgo/events
export const sgoUiListAllEventsGrouped = (metaOnly = {}) => async (dispatch) => {
  try {
    // keep meta only for UI usage (not added to URL)
    dispatch({ type: SGO_UI_EVENTS_GROUPED_REQUEST, meta: metaOnly });

    const { data } = await axios.get(`${UI_BASE}/events`, getAuthConfig());

    dispatch({
      type: SGO_UI_EVENTS_GROUPED_SUCCESS,
      payload: data?.data || [],
    });
    return data;
  } catch (err) {
    dispatch({
      type: SGO_UI_EVENTS_GROUPED_FAIL,
      payload: getErrorMessage(err),
    });
    throw err;
  }
};

// =================== EVENTS: BY SINGLE SPORT (ID/CODE) ===================
// GET /api/v1/sgo/sports/:sportID/events
export const sgoUiListEventsBySport =
  (sportIDOrName, metaOnly = {}) =>
  async (dispatch) => {
    try {
      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_REQUEST,
        meta: { sportID: sportIDOrName, ...metaOnly },
      });

      const { data } = await axios.get(
        `${UI_BASE}/sports/${encodeURIComponent(sportIDOrName)}/events`,
        getAuthConfig()
      );

      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_SUCCESS,
        payload: data?.data || [],
      });
      return data;
    } catch (err) {
      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };

// =================== EVENTS: BY SPORT (HUMAN NAME) ===================
// GET /api/v1/sgo/sports/name/:sportName/events
export const sgoUiListEventsBySportName =
  (sportName, metaOnly = {}) =>
  async (dispatch) => {
    try {
      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_NAME_REQUEST,
        meta: { sportName, ...metaOnly },
      });

      const { data } = await axios.get(
        `${UI_BASE}/sports/name/${encodeURIComponent(sportName)}/events`,
        getAuthConfig()
      );

      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_NAME_SUCCESS,
        payload: data?.data || [],
      });
      return data;
    } catch (err) {
      dispatch({
        type: SGO_UI_EVENTS_BY_SPORT_NAME_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };

// ========================= EVENT DETAIL =========================
// GET /api/v1/sgo/events/:eventID
export const sgoUiGetEventDetail =
  (eventID, metaOnly = {}) =>
  async (dispatch) => {
    try {
      dispatch({
        type: SGO_UI_EVENT_DETAIL_REQUEST,
        meta: { eventID, ...metaOnly },
      });

      const { data } = await axios.get(
        `${UI_BASE}/events/${encodeURIComponent(eventID)}`,
        getAuthConfig()
      );

      dispatch({
        type: SGO_UI_EVENT_DETAIL_SUCCESS,
        payload: data?.data || null,
      });
      return data;
    } catch (err) {
      dispatch({
        type: SGO_UI_EVENT_DETAIL_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };
