// src/reducers/sgoUiReducers.js
import {
  // SPORTS
  SGO_UI_SPORTS_REQUEST,
  SGO_UI_SPORTS_SUCCESS,
  SGO_UI_SPORTS_FAIL,

  // EVENTS (ALL / GROUPED)
  SGO_UI_EVENTS_GROUPED_REQUEST,
  SGO_UI_EVENTS_GROUPED_SUCCESS,
  SGO_UI_EVENTS_GROUPED_FAIL,

  // EVENTS (BY SPORT ID/CODE)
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

/* --------------------------------- SPORTS -------------------------------- */

const sportsInitialState = {
  loading: false,
  data: [], // [{ sportID, name, shortName }]
  error: null,
  message: null,
};

export const sgoUiSportsReducer = (state = sportsInitialState, action) => {
  switch (action.type) {
    case SGO_UI_SPORTS_REQUEST:
      return { ...state, loading: true, error: null, message: null };

    case SGO_UI_SPORTS_SUCCESS:
      return {
        ...state,
        loading: false,
        data: action.payload || [],
        message: "Sports fetched successfully.",
      };

    case SGO_UI_SPORTS_FAIL:
      return { ...state, loading: false, error: action.payload, message: null };

    case SGO_UI_CLEAR_ERRORS:
      return { ...state, error: null, message: null };

    default:
      return state;
  }
};

/* ---------------------------- EVENTS: GROUPED ----------------------------- */

const groupedInitialState = {
  loading: false,
  data: [], // [{ sportID, events: [eventListItem...] }]
  error: null,
  message: null,
  params: null, // optional: store last query params for UI
};

export const sgoUiEventsGroupedReducer = (state = groupedInitialState, action) => {
  switch (action.type) {
    case SGO_UI_EVENTS_GROUPED_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
        params: action.meta || null,
      };

    case SGO_UI_EVENTS_GROUPED_SUCCESS:
      return {
        ...state,
        loading: false,
        data: action.payload || [],
        message: "Events grouped by sport fetched successfully.",
      };

    case SGO_UI_EVENTS_GROUPED_FAIL:
      return { ...state, loading: false, error: action.payload, message: null };

    case SGO_UI_CLEAR_ERRORS:
      return { ...state, error: null, message: null };

    default:
      return state;
  }
};

/* --------------------------- EVENTS: BY SPORT (ID) ------------------------ */

const bySportInitialState = {
  loading: false,
  sportID: null, // optional: store what sport was requested
  data: [], // [eventListItem...]
  error: null,
  message: null,
  params: null,
};

export const sgoUiEventsBySportReducer = (state = bySportInitialState, action) => {
  switch (action.type) {
    case SGO_UI_EVENTS_BY_SPORT_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
        sportID: action.meta?.sportID || null,
        params: action.meta || null,
      };

    case SGO_UI_EVENTS_BY_SPORT_SUCCESS:
      return {
        ...state,
        loading: false,
        data: action.payload || [],
        message: "Events for sport fetched successfully.",
      };

    case SGO_UI_EVENTS_BY_SPORT_FAIL:
      return { ...state, loading: false, error: action.payload, message: null };

    case SGO_UI_CLEAR_ERRORS:
      return { ...state, error: null, message: null };

    default:
      return state;
  }
};

/* ---------------------- EVENTS: BY SPORT (NAME) -------------------------- */

const bySportNameInitialState = {
  loading: false,
  sportName: null, // e.g., "Cricket" / "Basketball"
  data: [], // [eventListItem...]
  error: null,
  message: null,
  params: null,
};

export const sgoUiEventsBySportNameReducer = (
  state = bySportNameInitialState,
  action
) => {
  switch (action.type) {
    case SGO_UI_EVENTS_BY_SPORT_NAME_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
        sportName: action.meta?.sportName || null,
        params: action.meta || null,
      };

    case SGO_UI_EVENTS_BY_SPORT_NAME_SUCCESS:
      return {
        ...state,
        loading: false,
        data: action.payload || [],
        message: "Events for sport (by name) fetched successfully.",
      };

    case SGO_UI_EVENTS_BY_SPORT_NAME_FAIL:
      return { ...state, loading: false, error: action.payload, message: null };

    case SGO_UI_CLEAR_ERRORS:
      return { ...state, error: null, message: null };

    default:
      return state;
  }
};

/* ----------------------------- EVENT DETAIL ------------------------------ */

const detailInitialState = {
  loading: false,
  data: null, // { eventID, status, teams, markets: [{marketName, items:[]}] ... }
  error: null,
  message: null,
  eventID: null,
};

export const sgoUiEventDetailReducer = (state = detailInitialState, action) => {
  switch (action.type) {
    case SGO_UI_EVENT_DETAIL_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
        eventID: action.meta?.eventID || null,
      };

    case SGO_UI_EVENT_DETAIL_SUCCESS:
      return {
        ...state,
        loading: false,
        data: action.payload || null,
        message: "Event detail fetched successfully.",
      };

    case SGO_UI_EVENT_DETAIL_FAIL:
      return { ...state, loading: false, error: action.payload, message: null };

    case SGO_UI_CLEAR_ERRORS:
      return { ...state, error: null, message: null };

    default:
      return state;
  }
};

// If you later want to import as a single object, you can export default:
// export default {
//   sgoUiSportsReducer,
//   sgoUiEventsGroupedReducer,
//   sgoUiEventsBySportReducer,
//   sgoUiEventsBySportNameReducer,
//   sgoUiEventDetailReducer,
// };
