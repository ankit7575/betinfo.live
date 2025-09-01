// src/reducers/offerReducer.js

import {
  OFFER_CREATE_REQUEST,
  OFFER_CREATE_SUCCESS,
  OFFER_CREATE_FAIL,
  OFFER_LIST_REQUEST,
  OFFER_LIST_SUCCESS,
  OFFER_LIST_FAIL,
  OFFER_UPDATE_REQUEST,
  OFFER_UPDATE_SUCCESS,
  OFFER_UPDATE_FAIL,
  OFFER_DELETE_REQUEST,
  OFFER_DELETE_SUCCESS,
  OFFER_DELETE_FAIL,
  CLEAR_ERRORS,
} from '../constants/offerConstants';

// ─── LIST OFFERS ────────────────────────────────────────────────────────────
const initialListState = {
  offers: [],
  loading: false,
  error: null,
};

export const offerListReducer = (state = initialListState, action) => {
  switch (action.type) {
    case OFFER_LIST_REQUEST:
      return { ...state, loading: true, error: null };

    case OFFER_LIST_SUCCESS:
      return { ...state, loading: false, offers: action.payload };

    case OFFER_LIST_FAIL:
      return { ...state, loading: false, error: action.payload };

    case CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

// ─── CREATE OFFER ───────────────────────────────────────────────────────────
const initialCreateState = {
  offer: null,
  loading: false,
  success: false,
  error: null,
};

export const offerCreateReducer = (state = initialCreateState, action) => {
  switch (action.type) {
    case OFFER_CREATE_REQUEST:
      return { ...state, loading: true, success: false, error: null };

    case OFFER_CREATE_SUCCESS:
      return { ...state,
        loading: false,
        success: true,
        offer: action.payload,
      };

    case OFFER_CREATE_FAIL:
      return { ...state, loading: false, error: action.payload };

    case CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

// ─── UPDATE OFFER ───────────────────────────────────────────────────────────
const initialUpdateState = {
  loading: false,
  success: false,
  error: null,
  offer: null,  // updated template
};

export const offerUpdateReducer = (state = initialUpdateState, action) => {
  switch (action.type) {
    case OFFER_UPDATE_REQUEST:
      return { ...state, loading: true, success: false, error: null };

    case OFFER_UPDATE_SUCCESS:
      return { ...state,
        loading: false,
        success: true,
        offer: action.payload,
      };

    case OFFER_UPDATE_FAIL:
      return { ...state, loading: false, error: action.payload };

    case CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};

// ─── DELETE OFFER ───────────────────────────────────────────────────────────
const initialDeleteState = {
  loading: false,
  success: false,
  error: null,
};

export const offerDeleteReducer = (state = initialDeleteState, action) => {
  switch (action.type) {
    case OFFER_DELETE_REQUEST:
      return { ...state, loading: true, success: false, error: null };

    case OFFER_DELETE_SUCCESS:
      return { ...state,
        loading: false,
        success: true,
      };

    case OFFER_DELETE_FAIL:
      return { ...state, loading: false, error: action.payload };

    case CLEAR_ERRORS:
      return { ...state, error: null };

    default:
      return state;
  }
};
