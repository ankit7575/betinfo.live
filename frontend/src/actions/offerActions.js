// src/actions/offerActions.js

import axios from "axios";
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
} from "../constants/offerConstants";

// Base API URL (no trailing slash)
const API_URL = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");

// Helper: retrieve auth token
const getToken = () => localStorage.getItem("accessToken");

// *** Centralized auth config ***  
const getAuthConfig = () => {
  const token = getToken();
  return {
    withCredentials: true,              // <--- ensures cookies travel across domains
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    },
  };
};


// Helper to normalize error messages
const getErrorMessage = (err) =>
  err.response?.data?.message ||
  err.response?.data?.error ||
  err.message ||
  "An unexpected error occurred";


// ─── CREATE OFFER ───────────────────────────────────────────────────────────
export const createOffer = (category, count) => async (dispatch) => {
  try {
    dispatch({ type: OFFER_CREATE_REQUEST });

    const { data } = await axios.post(
      `${API_URL}/admin/offers`,
      { category, count },
      getAuthConfig()
    );

    dispatch({
      type: OFFER_CREATE_SUCCESS,
      payload: data.offer,
    });
  } catch (err) {
    dispatch({
      type: OFFER_CREATE_FAIL,
      payload: getErrorMessage(err),
    });
  }
};


// ─── LIST OFFERS ────────────────────────────────────────────────────────────
export const listOffers = () => async (dispatch) => {
  try {
    dispatch({ type: OFFER_LIST_REQUEST });

    const { data } = await axios.get(
      `${API_URL}/admin/offers`,
      getAuthConfig()
    );

    dispatch({
      type: OFFER_LIST_SUCCESS,
      payload: data.offers,
    });
  } catch (err) {
    dispatch({
      type: OFFER_LIST_FAIL,
      payload: getErrorMessage(err),
    });
  }
};


// ─── UPDATE OFFER ───────────────────────────────────────────────────────────
export const updateOffer = (offerId, category, count) => async (dispatch) => {
  try {
    dispatch({ type: OFFER_UPDATE_REQUEST });

    const { data } = await axios.put(
      `${API_URL}/admin/offers/${offerId}`,
      { category, count },
      getAuthConfig()
    );

    dispatch({
      type: OFFER_UPDATE_SUCCESS,
      payload: data.offer,
    });
  } catch (err) {
    dispatch({
      type: OFFER_UPDATE_FAIL,
      payload: getErrorMessage(err),
    });
  }
};


// ─── DELETE OFFER ───────────────────────────────────────────────────────────
export const deleteOffer = (offerId) => async (dispatch) => {
  try {
    dispatch({ type: OFFER_DELETE_REQUEST });

    await axios.delete(
      `${API_URL}/admin/offers/${offerId}`,
      getAuthConfig()
    );

    dispatch({ type: OFFER_DELETE_SUCCESS });
  } catch (err) {
    dispatch({
      type: OFFER_DELETE_FAIL,
      payload: getErrorMessage(err),
    });
  }
};


// ─── CLEAR ERRORS ───────────────────────────────────────────────────────────
export const clearErrors = () => (dispatch) => {
  dispatch({ type: CLEAR_ERRORS });
};
