// src/reducers/videoReducers.js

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
  VIDEO_UPDATE_REQUEST,     // ← new
  VIDEO_UPDATE_SUCCESS,     // ← new
  VIDEO_UPDATE_FAIL,        // ← new
  VIDEO_DELETE_REQUEST,     // ← new
  VIDEO_DELETE_SUCCESS,     // ← new
  VIDEO_DELETE_FAIL,        // ← new
  CLEAR_ERRORS
} from '../constants/videoConstants';

// ────────────────────────────────────────────────
// videoUploadReducer: handles uploading a new video
// state shape: { loading, video, error }
// ────────────────────────────────────────────────
const initialUploadState = {
  loading: false,
  video: null,
  error: null
};
export const videoUploadReducer = (state = initialUploadState, action) => {
  switch (action.type) {
    case VIDEO_UPLOAD_REQUEST:
      return { ...state, loading: true, error: null };
    case VIDEO_UPLOAD_SUCCESS:
      return { loading: false, video: action.payload, error: null };
    case VIDEO_UPLOAD_FAIL:
      return { ...state, loading: false, error: action.payload };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

// ──────────────────────────────────────────────────────────
// audioGenerateReducer: handles generating/translating audio
// state shape: { loading, video (updated), success, error }
// ──────────────────────────────────────────────────────────
const initialAudioState = {
  loading: false,
  video: null,
  success: false,
  error: null
};
export const audioGenerateReducer = (state = initialAudioState, action) => {
  switch (action.type) {
    case AUDIO_GENERATE_REQUEST:
      return { ...state, loading: true, error: null, success: false };
    case AUDIO_GENERATE_SUCCESS:
      return { loading: false, video: action.payload, success: true, error: null };
    case AUDIO_GENERATE_FAIL:
      return { ...state, loading: false, error: action.payload, success: false };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

// ────────────────────────────────────────────────────────
// getVideoReducer: handles fetching a single video
// state shape: { loading, videoInfo, error }
// ────────────────────────────────────────────────────────
const initialVideoState = {
  loading: false,
  videoInfo: null,
  error: null
};
export const getVideoReducer = (state = initialVideoState, action) => {
  switch (action.type) {
    case GET_VIDEO_REQUEST:
      return { ...state, loading: true, error: null };
    case GET_VIDEO_SUCCESS:
      return { loading: false, videoInfo: action.payload, error: null };
    case GET_VIDEO_FAIL:
      return { ...state, loading: false, videoInfo: null, error: action.payload };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

// ────────────────────────────────────────────────────────
// getAllVideosReducer: handles fetching the list of all videos
// state shape: { loading, videos, error }
// ────────────────────────────────────────────────────────
const initialAllVideosState = {
  loading: false,
  videos: [],
  error: null
};
export const getAllVideosReducer = (state = initialAllVideosState, action) => {
  switch (action.type) {
    case GET_ALL_VIDEOS_REQUEST:
      return { ...state, loading: true, error: null };
    case GET_ALL_VIDEOS_SUCCESS:
      return { loading: false, videos: action.payload, error: null };
    case GET_ALL_VIDEOS_FAIL:
      return { loading: false, videos: [], error: action.payload };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

// ────────────────────────────────────────────────────────
// videoUpdateReducer: handles updating an existing video
// state shape: { loading, success, video, error }
// ────────────────────────────────────────────────────────
const initialUpdateState = {
  loading: false,
  success: false,
  video: null,
  error: null
};
export const videoUpdateReducer = (state = initialUpdateState, action) => {
  switch (action.type) {
    case VIDEO_UPDATE_REQUEST:
      return { ...state, loading: true, error: null, success: false };
    case VIDEO_UPDATE_SUCCESS:
      return { loading: false, success: true, video: action.payload, error: null };
    case VIDEO_UPDATE_FAIL:
      return { ...state, loading: false, error: action.payload, success: false };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};

// ────────────────────────────────────────────────────────
// videoDeleteReducer: handles deleting a video
// state shape: { loading, success, error }
// ────────────────────────────────────────────────────────
const initialDeleteState = {
  loading: false,
  success: false,
  error: null
};
export const videoDeleteReducer = (state = initialDeleteState, action) => {
  switch (action.type) {
    case VIDEO_DELETE_REQUEST:
      return { ...state, loading: true, error: null, success: false };
    case VIDEO_DELETE_SUCCESS:
      return { loading: false, success: true, error: null };
    case VIDEO_DELETE_FAIL:
      return { ...state, loading: false, error: action.payload, success: false };
    case CLEAR_ERRORS:
      return { ...state, error: null };
    default:
      return state;
  }
};
