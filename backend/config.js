// backend/config.js
const path = require("path");
const dotenv = require("dotenv");

// Load env from backend/config/config.env
dotenv.config({ path: path.join(__dirname, "config", "config.env") });

const cfg = {
  // Server
  port: process.env.PORT || 4000,
  nodeEnv: process.env.NODE_ENV || "production",

  // Database
  dbUri: process.env.DB_URI,

  // Auth
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtExpire: process.env.JWT_EXPIRE,
  cookieExpire: process.env.COOKIE_EXPIRE,

  // SMTP
  smtp: {
    service: process.env.SMTP_SERVICE,
    mail: process.env.SMTP_MAIL,
    password: process.env.SMTP_PASSWORD,
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    fromName: process.env.SMTP_FROM_NAME,
    fromEmail: process.env.SMTP_FROM_EMAIL,
  },

  // SSL
  ssl: {
    keyPath: process.env.SSL_KEY_PATH,
    certPath: process.env.SSL_CERT_PATH,
  },

  // 3rd‑party
  playmate: {
    url: process.env.PLAYMATE_URL,
    token: process.env.PLAYMATE_TOKEN,
  },
  digireach: {
    instanceId: process.env.DIGIREACH_INSTANCE_ID,
    accessToken: process.env.DIGIREACH_ACCESS_TOKEN,
  },

  // Redis
  redis: {
    url: process.env.REDIS_URL,
    username: process.env.REDIS_USERNAME,
    password: process.env.REDIS_PASSWORD,
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT || 0),
  },

  // Sports Game Odds (SGO)
  sgo: {
    baseUrl: process.env.SGO_BASE_URL || "https://api.sportsgameodds.com/v2",
    apiKey: process.env.SGO_API_KEY,
    oddIDs: process.env.SGO_ODD_IDS, // e.g. match_winner-game-ml,totals-game-ou
    includeOpposing:
      String(process.env.SGO_INCLUDE_OPPOSING || "").toLowerCase() === "true",
  },
};

// helpful warnings
if (!cfg.sgo.apiKey) console.warn("[SGO] Missing SGO_API_KEY in config.env");
if (!cfg.sgo.baseUrl) console.warn("[SGO] Missing SGO_BASE_URL in config.env");

module.exports = cfg;
