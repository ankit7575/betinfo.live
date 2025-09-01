const fs = require('fs/promises');
const path = require('path');
const googleTTS = require('google-tts-api');
// Node 18+ has global fetch
// If on older Node, uncomment the next line:
// const fetch = require('node-fetch');

/**
 * Generates an MP3 for arbitrarily long `text` in `lang`,
 * writes it under public/tts, and returns the public URL path.
 */
async function textToAudioFile(text, lang, originalFilename) {
  // 1) Split into TTS-friendly chunks
  const chunks = googleTTS.getAllAudioUrls(text, {
    lang,
    slow: false,
    host: 'https://translate.google.com',
  });

  const buffers = [];
  for (const chunk of chunks) {
    const url = typeof chunk === 'string' ? chunk : chunk.url;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch TTS chunk: ${res.status}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    buffers.push(Buffer.from(arrayBuffer));
  }

  // 2) Concatenate
  const finalBuffer = Buffer.concat(buffers);

  // 3) Ensure output folder
  const ttsDir = path.join(__dirname, '../public/tts');
  await fs.mkdir(ttsDir, { recursive: true });

  // 4) Derive filename
  const base = path.parse(originalFilename).name;
  const outName = `${base}-${lang}.mp3`;
  const outPath = path.join(ttsDir, outName);

  // 5) Write MP3
  await fs.writeFile(outPath, finalBuffer);

  // 6) Return the public path
  return `/tts/${outName}`;
}

module.exports = { textToAudioFile };
