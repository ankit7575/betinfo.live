// server/src/utils/apiClient.js
import axios from "axios";
import cfg from "../config.js";

/**
 * Axios client for SportsGameOdds (SGO) API
 * - Uses baseURL from config.env → SGO_BASE_URL
 * - Adds required header: x-api-key
 * - Cleans empty query params
 * - Normalizes errors
 *
 * Make sure your config.env has (prefer v2):
 *   SGO_BASE_URL=https://api.sportsgameodds.com/v2
 *   SGO_API_KEY=your_real_key
 */
const apiClient = axios.create({
  baseURL: cfg.sgo.baseUrl,
  timeout: 15000,
  headers: {
    "x-api-key": cfg.sgo.apiKey,
  },
  // only treat 2xx as success
  validateStatus: (status) => status >= 200 && status < 300,
});

// Warn early if misconfigured
if (!cfg?.sgo?.baseUrl) {
  // eslint-disable-next-line no-console
  console.warn("[SGO] Missing SGO_BASE_URL in config.env");
}
if (!cfg?.sgo?.apiKey) {
  // eslint-disable-next-line no-console
  console.warn("[SGO] Missing SGO_API_KEY in config.env");
}

// Strip undefined/null/empty-string params to avoid noisy URLs
apiClient.interceptors.request.use((config) => {
  if (config.params) {
    const p = { ...config.params };
    for (const k of Object.keys(p)) {
      if (p[k] === undefined || p[k] === null || p[k] === "") {
        delete p[k];
      }
    }
    config.params = p;
  }
  return config;
});

// Normalize errors to include response data when available
apiClient.interceptors.response.use(
  (resp) => resp,
  (err) => {
    const normalized = new Error(
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err?.message ||
      "Request failed"
    );
    normalized.status = err?.response?.status;
    normalized.data = err?.response?.data;
    normalized.config = err?.config;
    throw normalized;
  }
);

export default apiClient;
