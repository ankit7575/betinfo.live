// src/utils/auth.js
import { v4 as uuidv4 } from "uuid";
import axios from "axios";

// 1) Always send the HTTP-only cookie on every request
axios.defaults.withCredentials = true;

/**
 * Initialize your tab’s auth headers:
 *  • Re-apply any saved JWT
 *  • Initialize (or reuse) a per-tab clientId
 *
 * Call this *once* at app startup (e.g. in index.js)
 */
export function initAuth() {
  // A) Re-apply existing JWT, if any
  const token = localStorage.getItem("accessToken");
  if (token) {
    axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  }

  // B) Initialize/reuse clientId
  let cid = sessionStorage.getItem("clientId");
  if (!cid) {
    cid = uuidv4();
    sessionStorage.setItem("clientId", cid);
  }
  axios.defaults.headers.common["X-Client-Id"] = cid;

  return { token, cid };
}

/**
 * After login/OTP-verify:
 *  • Persist the new JWT
 *  • Rotate clientId so *other* tabs immediately break
 */
export function storeSession(accessToken) {
  // Persist JWT
  localStorage.setItem("accessToken", accessToken);
  axios.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;

  // Rotate clientId
  const cid = uuidv4();
  sessionStorage.setItem("clientId", cid);
  axios.defaults.headers.common["X-Client-Id"] = cid;

  return cid;
}
