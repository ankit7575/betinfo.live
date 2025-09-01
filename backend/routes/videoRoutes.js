// server/routes/videoRoutes.js

const express = require('express');
const multer  = require('multer');
const fs      = require('fs');
const path    = require('path');
const {
  uploadVideo,
  generateAudio,
  updateVideo,
  deleteVideo,
  getVideo,
  getAllVideos
} = require('../controller/videoController');

const router = express.Router();

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads/videos');
fs.mkdirSync(uploadDir, { recursive: true });

// Multer setup for video uploads
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename:   (_, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage });

// ───────────────────────────────────────────────
// Create video + initial TTS
// POST /api/v1/videos
// ───────────────────────────────────────────────
router.post('/videos', upload.single('video'), uploadVideo);

// ───────────────────────────────────────────────
// Generate or fetch extra audio track
// POST /api/v1/videos/:id/generate-audio
// ───────────────────────────────────────────────
router.post('/videos/:id/generate-audio', express.json(), generateAudio);

// ───────────────────────────────────────────────
// Update video metadata (title, category, sourceText)
// PUT /api/v1/videos/:id
// ───────────────────────────────────────────────
router.put('/videos/:id', express.json(), updateVideo);

// ───────────────────────────────────────────────
// Delete video + all its audio files
// DELETE /api/v1/videos/:id
// ───────────────────────────────────────────────
router.delete('/videos/:id', deleteVideo);

// ───────────────────────────────────────────────
// Public: list all videos
// GET /api/v1/videos
// ───────────────────────────────────────────────
router.get('/videos', getAllVideos);

// ───────────────────────────────────────────────
// Public: fetch one video by ID
// GET /api/v1/videos/:id
// ───────────────────────────────────────────────
router.get('/videos/:id', getVideo);

module.exports = router;
