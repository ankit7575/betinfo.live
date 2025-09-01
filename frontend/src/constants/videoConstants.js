// src/constants/videoConstants.js

// Upload a new video
export const VIDEO_UPLOAD_REQUEST   = 'VIDEO_UPLOAD_REQUEST';
export const VIDEO_UPLOAD_SUCCESS   = 'VIDEO_UPLOAD_SUCCESS';
export const VIDEO_UPLOAD_FAIL      = 'VIDEO_UPLOAD_FAIL';

// Generate translated audio for an existing video
export const AUDIO_GENERATE_REQUEST = 'AUDIO_GENERATE_REQUEST';
export const AUDIO_GENERATE_SUCCESS = 'AUDIO_GENERATE_SUCCESS';
export const AUDIO_GENERATE_FAIL    = 'AUDIO_GENERATE_FAIL';

// Fetch a single video’s metadata and audio tracks
export const GET_VIDEO_REQUEST      = 'GET_VIDEO_REQUEST';
export const GET_VIDEO_SUCCESS      = 'GET_VIDEO_SUCCESS';
export const GET_VIDEO_FAIL         = 'GET_VIDEO_FAIL';

// Fetch all videos
export const GET_ALL_VIDEOS_REQUEST  = 'GET_ALL_VIDEOS_REQUEST';
export const GET_ALL_VIDEOS_SUCCESS  = 'GET_ALL_VIDEOS_SUCCESS';
export const GET_ALL_VIDEOS_FAIL     = 'GET_ALL_VIDEOS_FAIL';

// Update existing video metadata (title, category, sourceText)
export const VIDEO_UPDATE_REQUEST   = 'VIDEO_UPDATE_REQUEST';
export const VIDEO_UPDATE_SUCCESS   = 'VIDEO_UPDATE_SUCCESS';
export const VIDEO_UPDATE_FAIL      = 'VIDEO_UPDATE_FAIL';

// Delete a video (and its associated TTS files)
export const VIDEO_DELETE_REQUEST   = 'VIDEO_DELETE_REQUEST';
export const VIDEO_DELETE_SUCCESS   = 'VIDEO_DELETE_SUCCESS';
export const VIDEO_DELETE_FAIL      = 'VIDEO_DELETE_FAIL';

// Clear error messages in any video-related slice
export const CLEAR_ERRORS           = 'CLEAR_ERRORS';
