// backend/utils/sgoClient.js
const axios = require("axios");
const cfg = require("../config");

// Prefer v2 if not provided
const initialBaseURL = cfg?.sgo?.baseUrl || "https://api.sportsgameodds.com/v2";
const apiKey = cfg?.sgo?.apiKey;

if (!apiKey) {
  console.warn("[SGO] Warning: Missing SGO_API_KEY. Requests will fail with 401/403.");
}

const client = axios.create({
  baseURL: initialBaseURL,
  timeout: 20000, // give a little extra headroom
  headers: { "x-api-key": apiKey },
  validateStatus: (s) => s >= 200 && s < 300,
});

// ------- Request interceptor: clean empty params -------
client.interceptors.request.use((config) => {
  if (config.params && typeof config.params === "object") {
    const p = { ...config.params };
    Object.keys(p).forEach((k) => {
      if (p[k] === undefined || p[k] === null || p[k] === "") delete p[k];
    });
    config.params = p;
  }
  return config;
});

// ------- Response interceptor: normalize errors + auto v1->v2 retry -------
client.interceptors.response.use(
  (res) => res,
  async (err) => {
    // Detect the common “use v2” error from SGO
    const status = err?.response?.status;
    const msg =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err?.message ||
      "";

    const looksLikeVersionError =
      status === 403 &&
      typeof msg === "string" &&
      msg.toLowerCase().includes("replace v1 with v2");

    const baseIsV1 =
      (err?.config?.baseURL || initialBaseURL || "").includes("/v1");
    const alreadyRetried = err?.config?.__retriedWithV2;

    // If we called v1 and got the version error, retry once with v2
    if (looksLikeVersionError && baseIsV1 && !alreadyRetried) {
      const retryCfg = {
        ...err.config,
        baseURL: (err.config.baseURL || initialBaseURL).replace("/v1", "/v2"),
        __retriedWithV2: true,
      };
      return axios.request(retryCfg);
    }

    // Normalize error object
    const e = new Error(msg || "Request failed");
    e.status = status;
    e.data = err?.response?.data;
    e.config = err?.config;
    throw e;
  }
);

module.exports = client;
