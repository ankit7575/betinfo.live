// client/src/actions/videoActions.js

import axios from "axios";
import {
  VIDEO_UPLOAD_REQUEST,
  VIDEO_UPLOAD_SUCCESS,
  VIDEO_UPLOAD_FAIL,
  AUDIO_GENERATE_REQUEST,
  AUDIO_GENERATE_SUCCESS,
  AUDIO_GENERATE_FAIL,
  GET_VIDEO_REQUEST,
  GET_VIDEO_SUCCESS,
  GET_VIDEO_FAIL,
  GET_ALL_VIDEOS_REQUEST,
  GET_ALL_VIDEOS_SUCCESS,
  GET_ALL_VIDEOS_FAIL,
  VIDEO_UPDATE_REQUEST,
  VIDEO_UPDATE_SUCCESS,
  VIDEO_UPDATE_FAIL,
  VIDEO_DELETE_REQUEST,
  VIDEO_DELETE_SUCCESS,
  VIDEO_DELETE_FAIL,
  CLEAR_ERRORS,
} from "../constants/videoConstants";

// Base URL (no trailing slash)
const API_URL = process.env.REACT_APP_API_URL?.replace(/\/+$/, "") || "";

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


// Helper: extract error message
const getErrorMessage = (err) =>
  err.response?.data?.error ||
  err.response?.data?.message ||
  err.message ||
  "An unexpected error occurred";

// —————— CLEAR ERRORS ——————
export const clearErrors = () => (dispatch) =>
  dispatch({ type: CLEAR_ERRORS });

// —————— UPLOAD VIDEO ——————
export const uploadVideo =
  (title, category, sourceText, videoFile) =>
  async (dispatch) => {
    try {
      dispatch({ type: VIDEO_UPLOAD_REQUEST });

      const form = new FormData();
      form.append("title", title);
      form.append("category", category);
      form.append("sourceText", sourceText);
      form.append("video", videoFile);

      const { data } = await axios.post(
        `${API_URL}/videos`,
        form,
        getAuthConfig(true)
      );

      dispatch({ type: VIDEO_UPLOAD_SUCCESS, payload: data });
      return data;
    } catch (err) {
      dispatch({
        type: VIDEO_UPLOAD_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };

// —————— GENERATE TRANSLATED AUDIO ——————
export const generateAudio =
  (videoId, lang) =>
  async (dispatch) => {
    try {
      dispatch({ type: AUDIO_GENERATE_REQUEST });

      const { data } = await axios.post(
        `${API_URL}/videos/${videoId}/generate-audio`,
        { lang },
        getAuthConfig()
      );

      dispatch({ type: AUDIO_GENERATE_SUCCESS, payload: data });
      return data;
    } catch (err) {
      dispatch({
        type: AUDIO_GENERATE_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };

// —————— FETCH ALL VIDEOS ——————
export const getAllVideos = () => async (dispatch) => {
  try {
    dispatch({ type: GET_ALL_VIDEOS_REQUEST });

    const { data } = await axios.get(
      `${API_URL}/videos`,
      getAuthConfig()
    );

    dispatch({ type: GET_ALL_VIDEOS_SUCCESS, payload: data });
    return data;
  } catch (err) {
    dispatch({
      type: GET_ALL_VIDEOS_FAIL,
      payload: getErrorMessage(err),
    });
    throw err;
  }
};

// —————— FETCH SINGLE VIDEO ——————
export const getVideo = (videoId) => async (dispatch) => {
  try {
    dispatch({ type: GET_VIDEO_REQUEST });

    const { data } = await axios.get(
      `${API_URL}/videos/${videoId}`,
      getAuthConfig()
    );

    dispatch({ type: GET_VIDEO_SUCCESS, payload: data });
    return data;
  } catch (err) {
    dispatch({
      type: GET_VIDEO_FAIL,
      payload: getErrorMessage(err),
    });
    throw err;
  }
};

// —————— UPDATE VIDEO METADATA ——————
export const updateVideo =
  (videoId, { title, category, sourceText }) =>
  async (dispatch) => {
    try {
      dispatch({ type: VIDEO_UPDATE_REQUEST });

      const { data } = await axios.put(
        `${API_URL}/videos/${videoId}`,
        { title, category, sourceText },
        getAuthConfig()
      );

      dispatch({ type: VIDEO_UPDATE_SUCCESS, payload: data });
      return data;
    } catch (err) {
      dispatch({
        type: VIDEO_UPDATE_FAIL,
        payload: getErrorMessage(err),
      });
      throw err;
    }
  };

// —————— DELETE VIDEO ——————
export const deleteVideo = (videoId) => async (dispatch) => {
  try {
    dispatch({ type: VIDEO_DELETE_REQUEST });

    await axios.delete(
      `${API_URL}/videos/${videoId}`,
      getAuthConfig()
    );

    dispatch({ type: VIDEO_DELETE_SUCCESS, payload: videoId });
    return videoId;
  } catch (err) {
    dispatch({
      type: VIDEO_DELETE_FAIL,
      payload: getErrorMessage(err),
    });
    throw err;
  }
};
