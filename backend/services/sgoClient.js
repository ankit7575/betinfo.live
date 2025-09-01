// server/src/utils/sgoClient.js
import axios from "axios";
import cfg from "../config.js";

/**
 * Axios client for SportsGameOdds API
 * Uses x-api-key header as required by SGO.
 * Make sure SGO_BASE_URL in config.env points to v2:
 *   SGO_BASE_URL=https://api.sportsgameodds.com/v2
 */
const sgoClient = axios.create({
  baseURL: cfg.sgo.baseUrl,
  timeout: 15000,
  headers: {
    "x-api-key": cfg.sgo.apiKey,
  },
});

// Clean empty params so the API doesn’t get undefineds
sgoClient.interceptors.request.use((config) => {
  if (config.params) {
    const p = { ...config.params };
    Object.keys(p).forEach((k) => {
      if (p[k] === undefined || p[k] === null || p[k] === "") delete p[k];
    });
    config.params = p;
  }
  return config;
});

export default sgoClient;
