const mongoose = require('mongoose');

const TranslationSchema = new mongoose.Schema({
  lang:           { type: String, required: true },
  translatedText: { type: String, required: true },
  audioUrl:       { type: String, required: true }
}, { _id: false });

const VideoSchema = new mongoose.Schema({
  title:         { type: String, required: true },
  category:      { type: String, required: true },
  videoPath:     { type: String, required: true },
  videoFilename: { type: String, required: true },
  sourceText:    { type: String, required: true },
  translations:  [TranslationSchema],
  createdAt:     { type: Date,   default: Date.now }
}, {
  toJSON:   { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for frontend video URL
VideoSchema.virtual('videoUrl').get(function() {
  return this.videoPath;
});

// Virtual for simplified audioTracks: [{ lang, url }, ...]
VideoSchema.virtual('audioTracks').get(function() {
  return this.translations.map(t => ({
    lang: t.lang,
    url:  t.audioUrl
  }));
});

// Transform _id → id and remove __v
function omitPrivate(doc, ret) {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
}
VideoSchema.set('toJSON',   { virtuals: true, transform: omitPrivate });
VideoSchema.set('toObject', { virtuals: true, transform: omitPrivate });

module.exports = mongoose.model('Video', VideoSchema);
