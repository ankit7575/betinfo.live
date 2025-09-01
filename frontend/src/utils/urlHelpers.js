// client/src/utils/urlHelpers.js

/**
 * Given a backend path like "/uploads/videos/xyz.mp4" or "/tts/abc.mp3",
 * returns the full URL using REACT_APP_SOCKET_URL and encodes spaces.
 */
export function getMediaUrl(relativePath) {
  // 1) Take the socket URL (no trailing slash)
  const base = (process.env.REACT_APP_SOCKET_URL || "")
    .replace(/\/+$/, "");

  // 2) Ensure the relativePath starts with a slash
  const rel = relativePath.startsWith("/")
    ? relativePath
    : `/${relativePath}`;

  // 3) encodeURI will percent‐encode spaces and other unsafe chars
  return `${base}${encodeURI(rel)}`;
}
