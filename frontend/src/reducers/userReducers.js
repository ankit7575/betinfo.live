// src/reducers/userReducers.js

import {
  REGISTER_USER_REQUEST,
  REGISTER_USER_SUCCESS,
  REGISTER_USER_FAIL,
  VERIFY_SIGNUP_OTP_REQUEST,
  VERIFY_SIGNUP_OTP_SUCCESS,
  VERIFY_SIGNUP_OTP_FAIL,
  RESEND_SIGNUP_OTP_REQUEST,
  RESEND_SIGNUP_OTP_SUCCESS,
  RESEND_SIGNUP_OTP_FAIL,
  LOGIN_USER_REQUEST,
  LOGIN_USER_SUCCESS,
  LOGIN_USER_FAIL,
  LOGOUT_USER,
  LOGOUT_USER_FAIL,
  FORGOT_PASSWORD_REQUEST,
  FORGOT_PASSWORD_SUCCESS,
  FORGOT_PASSWORD_FAIL,
  RESET_PASSWORD_REQUEST,
  RESET_PASSWORD_SUCCESS,
  RESET_PASSWORD_FAIL,
  LOAD_USER_REQUEST,
  LOAD_USER_SUCCESS,
  LOAD_USER_FAIL,
  UPDATE_PROFILE_REQUEST,
  UPDATE_PROFILE_SUCCESS,
  UPDATE_PROFILE_FAIL,
  UPDATE_PASSWORD_REQUEST,
  UPDATE_PASSWORD_SUCCESS,
  UPDATE_PASSWORD_FAIL,
  ALL_USERS_REQUEST,
  ALL_USERS_SUCCESS,
  ALL_USERS_FAIL,
  SINGLE_USER_REQUEST,
  SINGLE_USER_SUCCESS,
  SINGLE_USER_FAIL,
  UPDATE_USER_ROLE_REQUEST,
  UPDATE_USER_ROLE_SUCCESS,
  UPDATE_USER_ROLE_FAIL,
  DELETE_USER_REQUEST,
  DELETE_USER_SUCCESS,
  DELETE_USER_FAIL,

  ADMIN_ADD_COINS_REQUEST,
  ADMIN_ADD_COINS_SUCCESS,
  ADMIN_ADD_COINS_FAIL,
  CLEAR_ERRORS,
} from "../constants/userConstants.js";

const initialState = {
  user: null,
  loading: false,
  isAuthenticated: false,
  error: null,
  message: null,
  isUserLoaded: false,
  isUpdated: false,
  isPasswordUpdated: false,
  isDeleted: false,
  users: [],
  selectedUser: null,
};

export const userReducer = (state = initialState, action) => {
  switch (action.type) {
    // ─── OTP & Registration ───────────────────────────
    case REGISTER_USER_REQUEST:
    case VERIFY_SIGNUP_OTP_REQUEST:
    case RESEND_SIGNUP_OTP_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
      };

    case REGISTER_USER_SUCCESS:
      return {
        ...state,
        loading: false,
        // user not yet authenticated until they verify OTP
        message: action.payload.message || "OTP sent to WhatsApp",
      };

    case RESEND_SIGNUP_OTP_SUCCESS:
      return {
        ...state,
        loading: false,
        message: action.payload.message || "OTP resent to WhatsApp",
      };

    case VERIFY_SIGNUP_OTP_SUCCESS:
      return {
        ...state,
        loading: false,
        isAuthenticated: true,
        user: action.payload.user,
        message: action.payload.message || "Signup complete",
      };

    case REGISTER_USER_FAIL:
    case VERIFY_SIGNUP_OTP_FAIL:
    case RESEND_SIGNUP_OTP_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Auth / Load ────────────────────────────────────
    case LOGIN_USER_REQUEST:
    case LOAD_USER_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
      };

    case LOGIN_USER_SUCCESS:
    case LOAD_USER_SUCCESS:
      return {
        ...state,
        loading: false,
        isAuthenticated: true,
        user: action.payload,
        isUserLoaded: true,
      };

    case LOGIN_USER_FAIL:
    case LOAD_USER_FAIL:
      return {
        ...state,
        loading: false,
        isAuthenticated: false,
        user: null,
        error: action.payload,
      };

    case LOGOUT_USER:
      return {
        ...initialState,
      };

    case LOGOUT_USER_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Profile & Password Updates ──────────────────────
    case UPDATE_PROFILE_REQUEST:
    case UPDATE_PASSWORD_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
      };

    case UPDATE_PROFILE_SUCCESS:
      return {
        ...state,
        loading: false,
        isUpdated: true,
        message: action.payload || "Profile updated successfully",
      };

    case UPDATE_PASSWORD_SUCCESS:
      return {
        ...state,
        loading: false,
        isPasswordUpdated: true,
        message: action.payload || "Password updated successfully",
      };

    case UPDATE_PROFILE_FAIL:
    case UPDATE_PASSWORD_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Forgot / Reset Password ─────────────────────────
    case FORGOT_PASSWORD_REQUEST:
    case RESET_PASSWORD_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
      };

    case FORGOT_PASSWORD_SUCCESS:
    case RESET_PASSWORD_SUCCESS:
      return {
        ...state,
        loading: false,
        message: action.payload,
      };

    case FORGOT_PASSWORD_FAIL:
    case RESET_PASSWORD_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Admin: Single User ───────────────────────────────
    case SINGLE_USER_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
      };

    case SINGLE_USER_SUCCESS:
      return {
        ...state,
        loading: false,
        selectedUser: action.payload,
      };

    case SINGLE_USER_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Admin: Update/Delete ─────────────────────────────
    case UPDATE_USER_ROLE_REQUEST:
    case DELETE_USER_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        isUpdated: false,
        isDeleted: false,
      };

    case UPDATE_USER_ROLE_SUCCESS:
      return {
        ...state,
        loading: false,
        isUpdated: true,
        message: action.payload || "User role updated successfully",
      };

    case DELETE_USER_SUCCESS:
      return {
        ...state,
        loading: false,
        isDeleted: true,
        message: action.payload?.message || "User deleted successfully",
      };

    case UPDATE_USER_ROLE_FAIL:
    case DELETE_USER_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };

    // ─── Admin: Add Arbitrary Coins ───────────────────────
    case ADMIN_ADD_COINS_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        message: null,
      };

    case ADMIN_ADD_COINS_SUCCESS: {
      const { keysAvailable, coinAvailable, message } = action.payload;
      const updateUserCoins = (u) =>
        u ? { ...u, keysAvailable, coinAvailable } : u;

      return {
        ...state,
        loading: false,
        message: message || "Coins added successfully.",
        user: updateUserCoins(state.user),
        selectedUser: updateUserCoins(state.selectedUser),
      };
    }

    case ADMIN_ADD_COINS_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };
      

    // ─── Clear Errors ────────────────────────────────────
    case CLEAR_ERRORS:
      return {
        ...state,
        error: null,
        message: null,
      };

    default:
      return state;
  }
};

export const allUsersReducer = (state = { users: [] }, action) => {
  switch (action.type) {
    case ALL_USERS_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
      };
    case ALL_USERS_SUCCESS:
      return {
        ...state,
        loading: false,
        users: action.payload,
      };
    case ALL_USERS_FAIL:
      return {
        ...state,
        loading: false,
        error: action.payload,
      };
    case CLEAR_ERRORS:
      return {
        ...state,
        error: null,
      };
    default:
      return state;
  }
};
