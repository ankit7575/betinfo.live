// server/app.js

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const errorMiddleware = require("./middleware/error");

// ------------------------------
// Helpers
// ------------------------------
/** Gracefully support routes exported via CJS or ESM default */
const ensureRouter = (mod) => (mod && mod.default ? mod.default : mod);

// ------------------------------
// Import routes (CommonJS or ESM safe)
// ------------------------------
const userRoutes        = ensureRouter(require("./routes/userRoute"));
const planRoutes        = ensureRouter(require("./routes/planRoutes"));
const transactionRoute  = ensureRouter(require("./routes/transactionRoute"));
const coinRoute         = ensureRouter(require("./routes/coinRoute"));
const matchRoutes       = ensureRouter(require("./routes/matchRoutes"));
const betfairRoutes     = ensureRouter(require("./routes/betfairRoutes"));
const scoreRoute        = ensureRouter(require("./routes/score"));
const userOddsRoute     = ensureRouter(require("./routes/userOddsRoutes"));
const videoRoutes       = ensureRouter(require("./routes/videoRoutes"));
const offerRoutes       = ensureRouter(require("./routes/offerRoutes"));
/** NEW: SportsGameOdds routes */
const sgoRoutes         = ensureRouter(require("./routes/sgoRoutes"));
const matchAndOddsRoutes = require('./routes/matchAndOddsroutes');
const app = express();

// If you're behind a proxy (cPanel/Apache/NGINX)
app.set("trust proxy", 1);

// ------------------------------
// CORS
// ------------------------------
const allowedOrigins = [
  "http://localhost:3000",
  "http://192.168.1.4:3000",
  "http://192.168.1.7:3000",
  "https://betinfo.live",
  "https://www.betinfo.live",
  "https://backend.betinfo.live",
    "http://192.168.137.1:3000",
];

// Allow same-site tools (e.g., Postman/cron) with no Origin header
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    console.error(`❌ CORS blocked for origin: ${origin}`);
    return callback(new Error("CORS not allowed by server"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};

// Handle preflight fast
app.options("*", cors(corsOptions));
app.use(cors(corsOptions));

// ------------------------------
// Core middlewares
// ------------------------------
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// ------------------------------
// Static files
// ------------------------------
app.use(
  "/uploads/videos",
  express.static(path.join(__dirname, "uploads/videos"))
);
app.use("/tts", express.static(path.join(__dirname, "public/tts")));

// ------------------------------
// Health check
// ------------------------------
app.get("/", (_req, res) => {
  res.status(200).send("✅ Backend is running via Node.js + Apache proxy.");
});

// ------------------------------
// API routes
// ------------------------------
app.use("/api", scoreRoute);

app.use("/api/v1", userRoutes);
app.use("/api/v1", coinRoute);
app.use("/api/v1", matchRoutes);
app.use("/api/v1", betfairRoutes);
app.use("/api/v1", userOddsRoute);
app.use("/api/v1", videoRoutes);
app.use("/api/v1", offerRoutes);

app.use("/api/v1/plans", planRoutes);
app.use("/api/v1/transaction", transactionRoute);

/** NEW: SportsGameOdds (SGO) endpoints */
app.use("/api/v1/sgo", sgoRoutes);

app.use('/api/V1/du', matchAndOddsRoutes); // <-- mount here
// ------------------------------
// 404 handler (only for /api/*)
// ------------------------------
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ success: false, error: "Route not found" });
  }
  return next();
});

// ------------------------------
// Error middleware (keep last)
// ------------------------------
app.use(errorMiddleware);

module.exports = app;
