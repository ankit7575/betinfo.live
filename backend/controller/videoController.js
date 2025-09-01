// server/controllers/videoController.js

const mongoose            = require('mongoose');
const Video               = require('../models/Video');
const { textToAudioFile } = require('../utils/textToAudio');
const fs                  = require('fs/promises');
const path                = require('path');

/**
 * Dynamically import '@vitalets/google-translate-api' and return its
 * translate function (either named or default export).
 */
async function loadTranslateFn() {
  const mod = await import('@vitalets/google-translate-api');
  if (typeof mod.translate === 'function') return mod.translate;
  if (typeof mod.default === 'function')   return mod.default;
  throw new Error('Cannot find a translate function in google-translate-api');
}

// ─────────────────────────────────────────────
// POST   /api/v1/videos
// ─────────────────────────────────────────────
exports.uploadVideo = async (req, res) => {
  try {
    const { title, category, sourceText, lang } = req.body;
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'Video file is required' });
    }

    // 1) Create DB record
    let video = await Video.create({
      title,
      category,
      videoPath: `/uploads/videos/${file.filename}`,
      videoFilename: file.originalname,
      sourceText,
      translations: []
    });

    // 2) Translate (if needed) & TTS
    const translateFn   = await loadTranslateFn();
    const defaultLang   = lang || 'en';
    const textToConvert = defaultLang === 'en'
      ? sourceText
      : (await translateFn(sourceText, { to: defaultLang })).text;
    const audioUrl = await textToAudioFile(
      textToConvert,
      defaultLang,
      file.originalname
    );

    // 3) Save first translation
    video.translations.push({ lang: defaultLang, translatedText: textToConvert, audioUrl });
    await video.save();

    // 4) Reload & return
    video = await Video.findById(video._id);
    return res.status(201).json(video.toJSON());
  } catch (err) {
    console.error('Upload Error:', err);
    return res.status(500).json({ error: 'Upload & audio generation failed' });
  }
};

// ───────────────────────────────────────────────────────
// POST   /api/v1/videos/:id/generate-audio
// ───────────────────────────────────────────────────────
exports.generateAudio = async (req, res) => {
  try {
    const { id }   = req.params;
    const { lang } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid video ID' });
    }

    let video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // already exists?
    if (video.translations.some(t => t.lang === lang)) {
      video = await Video.findById(id);
      return res.json(video.toJSON());
    }

    // translate & tts
    const translateFn = await loadTranslateFn();
    const { text: translatedText } = await translateFn(video.sourceText, { to: lang });
    const audioUrl = await textToAudioFile(translatedText, lang, video.videoFilename);

    video.translations.push({ lang, translatedText, audioUrl });
    await video.save();

    video = await Video.findById(id);
    return res.json(video.toJSON());
  } catch (err) {
    console.error('TTS Generation Error:', err);
    return res.status(500).json({ error: 'TTS generation failed' });
  }
};

// ───────────────────────────────────────────
// GET    /api/v1/videos/:id
// ───────────────────────────────────────────
exports.getVideo = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid video ID' });
    }
    const video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }
    return res.json(video.toJSON());
  } catch (err) {
    console.error('Fetch Video Error:', err);
    return res.status(500).json({ error: 'Failed to fetch video' });
  }
};

// ───────────────────────────────────────────
// GET    /api/v1/videos
// ───────────────────────────────────────────
exports.getAllVideos = async (req, res) => {
  try {
    const videos = await Video.find().sort({ createdAt: -1 });
    return res.json(videos.map(v => v.toJSON()));
  } catch (err) {
    console.error('Fetch All Videos Error:', err);
    return res.status(500).json({ error: 'Failed to fetch videos' });
  }
};

// ───────────────────────────────────────────
// PUT    /api/v1/videos/:id
// ───────────────────────────────────────────
exports.updateVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, category, sourceText } = req.body;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid video ID' });
    }

    const video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    video.title      = title      ?? video.title;
    video.category   = category   ?? video.category;
    video.sourceText = sourceText ?? video.sourceText;
    await video.save();

    return res.json(video.toJSON());
  } catch (err) {
    console.error('Update Video Error:', err);
    return res.status(500).json({ error: 'Failed to update video' });
  }
};

// ───────────────────────────────────────────
// DELETE /api/v1/videos/:id
// ───────────────────────────────────────────
exports.deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid video ID' });
    }

    const video = await Video.findById(id);
    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // delete video file
    const videoFilePath = path.join(__dirname, '../', video.videoPath);
    await fs.unlink(videoFilePath).catch(() => {});

    // delete TTS files
    for (const t of video.translations) {
      const audioRel = t.audioUrl;                 // e.g. "/tts/foo-en.mp3"
      const audioAbs = path.join(__dirname, '../public', audioRel);
      await fs.unlink(audioAbs).catch(() => {});
    }

    // remove DB record
    await Video.deleteOne({ _id: id });

    return res.json({ message: 'Video and associated audio deleted.' });
  } catch (err) {
    console.error('Delete Video Error:', err);
    return res.status(500).json({ error: 'Failed to delete video' });
  }
};
