// models/matchModel.js
const mongoose = require('mongoose');

/* -------------------------------------------------------------------------- */
/*                                   Shared                                   */
/* -------------------------------------------------------------------------- */

// Generic price level (for odds ladders). Allow nulls to match provider payloads.
const oddsSchema = new mongoose.Schema(
  {
    price: { type: Number, required: false }, // provider can send null
    size:  { type: Number, required: false },
    level: { type: Number, required: false }, // if provider includes index
  },
  { _id: false }
);

// Snapshot of runner odds (history)
const runnerOddsSnapshotSchema = new mongoose.Schema(
  {
    lastPriceTraded: { type: Number },
    ex: {
      availableToBack: [oddsSchema],
      availableToLay: [oddsSchema],
    },
    // mirrors (some feeds mirror ladders directly)
    back: [oddsSchema],
    lay:  [oddsSchema],
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/*                                   Sports                                   */
/* -------------------------------------------------------------------------- */
/**
 * From: GET /api/v2/fetch_data?Action=listEventTypes
 * Example: { eventType: { id: "4", name: "Cricket" }, marketCount: 295 }
 */
const sportSchema = new mongoose.Schema(
  {
    sportId:     { type: String, required: true, index: true }, // dynamic: "1","2","3","4",...
    sportName:   { type: String, required: true },
    marketCount: { type: Number },
  },
  { timestamps: true }
);
sportSchema.index({ sportId: 1 }, { unique: true });

/* -------------------------------------------------------------------------- */
/*                                Competitions                                */
/* -------------------------------------------------------------------------- */
/**
 * From: GET /api/new/getCompetitions?id=<sportId>
 */
const competitionSchema = new mongoose.Schema(
  {
    competitionId:   { type: String, required: true },
    competitionName: { type: String, required: true },
    competitionRegion: { type: String },

    sportId:   { type: String, required: true },  // store as provided
    sportName: { type: String },                  // optional convenience

    marketCount: { type: Number },
  },
  { timestamps: true }
);
competitionSchema.index(
  { competitionId: 1, sportId: 1 },
  { unique: true, name: 'uniq_competition_per_sport' }
);
competitionSchema.index({ sportId: 1 });

/* -------------------------------------------------------------------------- */
/*                                  Admin/User                                */
/* -------------------------------------------------------------------------- */

// Admin odds/amount/profit history per runner (for lay/back tracking)
const adminOddsHistorySchema = new mongoose.Schema(
  {
    odds: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Ammount: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Profit: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Admin-set odds for each runner
const adminBetfairOddsSchema = new mongoose.Schema(
  {
    selectionId: { type: Number, required: true },
    runnerName:  { type: String, required: true },
    odds: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Ammount: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Profit: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    createdAt: { type: Date, default: Date.now },
    layingHistory: [adminOddsHistorySchema],
  },
  { _id: false }
);

// User own odds for each runner
const userOwnOddsSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    runners: [
      {
        selectionId:    { type: Number, required: true },
        runnerName:     { type: String, required: true },
        layingHistory:  [adminOddsHistorySchema],
      }
    ],
  },
  { _id: false }
);

// User-specific odds snapshot history (per update)
const userBetfairOddsHistorySchema = new mongoose.Schema(
  {
    odds: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Ammount: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Profit: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

// User-calculated odds for a runner (per user, per runner)
const userBetfairOddsSchema = new mongoose.Schema(
  {
    userId:      { type: String, required: true },
    selectionId: { type: Number, required: true },
    runnerName:  { type: String, required: true },
    odds: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Ammount: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    Profit: {
      back: { type: Number, default: 0 },
      lay:  { type: Number, default: 0 },
    },
    referenceAdminOpeningBalance: { type: Number, default: 200000 },
    userOpeningBalance: { type: Number },
    createdAt: { type: Date, default: Date.now },
    history:   [userBetfairOddsHistorySchema],
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/*                              Live Odds (Runner)                             */
/* -------------------------------------------------------------------------- */
/**
 * Compatible with:
 * - /api/new/GetMarketOdds?market_id=...
 * - /api/new/gerunners?MarketID=...&sportid=...
 *
 * Supports both ladder shapes:
 * - ex.availableToBack / ex.availableToLay     (new shape)
 * - availableToBack / availableToLay           (old/direct shape)
 */
const runnerOddsSchema = new mongoose.Schema(
  {
    selectionId:   { type: mongoose.Schema.Types.Mixed, required: true }, // number | string
    runnerName:    { type: String, required: true },

    // From gerunners
    handicap:      { type: Number },
    sortPriority:  { type: Number },

    // Optional flags.
    status:         { type: String },     // ACTIVE | SUSPENDED | etc.
    lastPriceTraded:{ type: Number },

    // New ladder container (preferred by provider)
    ex: {
      availableToBack: [oddsSchema],
      availableToLay:  [oddsSchema],
    },

    // Mirrors (kept for backward compatibility with your old code)
    availableToBack: [oddsSchema],
    availableToLay:  [oddsSchema],
    back:            [oddsSchema],
    lay:             [oddsSchema],

    // Optional history snapshots (if you want to record polling ticks)
    oddsHistory:     [runnerOddsSnapshotSchema],
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/*                                   Markets                                  */
/* -------------------------------------------------------------------------- */
/**
 * From:
 *  - GET /api/new/geMarketsList?EventID=<eventId>&sportid=<sportId>
 *  - GET /api/new/GetMarketOdds?market_id=<marketId>
 *  - GET /api/new/gerunners?MarketID=<marketId>&sportid=<sportId>
 */
const marketSchema = new mongoose.Schema(
  {
    marketId:        { type: String, required: true },
    marketName:      { type: String },
    marketStartTime: { type: Date },
    status:          { type: String }, // OPEN | SUSPENDED | CLOSED | etc.
    inplay:          { type: Boolean },
    totalMatched:    { type: Number },

    // Runners (teams/draw etc.)
    runners:         [runnerOddsSchema],
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/*                                   Match                                    */
/* -------------------------------------------------------------------------- */

const matchSchema = new mongoose.Schema(
  {
    /* ------------------------------ Identity ------------------------------ */
    eventId:   { type: String, required: true, unique: true },
    eventName: { type: String },

    /* --------- Competition / Sport (keep old names, add new fields) ------- */
    tournamentId:     { type: String },            // legacy alias; optional
    competitionId:    { type: String },            // from provider `sid`
    competitionName:  { type: String, required: true },
    sportId:          { type: String },            // "1","2","3","4",...
    sportName:        { type: String },

    /* -------------------------- Admin controls --------------------------- */
    selected:    { type: Boolean, default: true },
    adminStatus: { type: String, default: '' },    // e.g., Rainy, Postponed

    /* ------------------------- Runners/Players --------------------------- */
    matchRunners: [
      {
        runnerName: { type: String, required: true },
        runnerId:   { type: String },
      }
    ],

    /* --------------------------- Markets (new) --------------------------- */
    markets: [marketSchema],

    /* --------------------------- Scheduling ------------------------------ */
    openDate:  { type: Date, required: true },
    expiresAt: { type: Date }, // TTL auto-delete after 48 hours

    /* ------------------------------ Status ------------------------------- */
    status: { type: String }, // Fetched/derived

    /* -------------------------- Scoreboard/Stats ------------------------- */
    scoreData: {
      score:      { type: String },
      score2:     { type: String },
      wicket:     { type: String },
      wicket2:    { type: String },
      ballsdone:  { type: Number },
      ballsdone2: { type: Number },
      team1:      { type: String },
      team2:      { type: String },
    },

    /* ------------------------------ Finance ------------------------------ */
    openingbalance: { type: Number },
    userOpeningbalanceHistory: [
      {
        userId: { type: String },
        amount: { type: Number },
        date:   { type: Date, default: Date.now },
      }
    ],

    /* ------------------------------ Odds Data ---------------------------- */
    adminBetfairOdds: [adminBetfairOddsSchema], // Admin-defined
    userOwnOdds:      [userOwnOddsSchema],      // User-defined odds
    // Flat live-odds array for compatibility (you can fill from the "Match Odds" market):
    betfairOdds:      [runnerOddsSchema],
    userBetfairOdds:  [userBetfairOddsSchema],
  },
  { timestamps: true }
);

/* -------------------------------- Indexes -------------------------------- */

matchSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
matchSchema.index({ 'markets.marketId': 1 });

// Helpful index for “find runner name by (marketId, selectionId)”
matchSchema.index(
  { 'markets.marketId': 1, 'markets.runners.selectionId': 1 },
  { name: 'idx_market_runner_selection' }
);

/* --------------------------------- Hooks --------------------------------- */

matchSchema.pre('save', function (next) {
  // Validate required runner fields in adminBetfairOdds
  for (const adminOdds of this.adminBetfairOdds || []) {
    if (!adminOdds.runnerName || adminOdds.selectionId === undefined || adminOdds.selectionId === null) {
      return next(new Error('runnerName and selectionId must be set in adminBetfairOdds.'));
    }
  }
  // Set expiresAt to 48 hours after openDate if not already set
  if (!this.expiresAt && this.openDate) {
    this.expiresAt = new Date(this.openDate.getTime() + 48 * 60 * 60 * 1000);
  }
  next();
});

/* ---------------------------- Helper Lookups ------------------------------ */

// Static: find runnerName by (marketId, selectionId)
matchSchema.statics.lookupRunner = async function ({ marketId, selectionId }) {
  const doc = await this.findOne(
    { 'markets.marketId': String(marketId), 'markets.runners.selectionId': selectionId },
    { 'markets.$': 1 } // project only the matched market
  ).lean();

  if (!doc || !doc.markets || !doc.markets[0]) return null;
  const market = doc.markets[0];
  const runner = (market.runners || []).find(r => String(r.selectionId) === String(selectionId));
  return runner ? { runnerName: runner.runnerName, selectionId: runner.selectionId, marketId: market.marketId } : null;
};

/* -------------------------------- Exports -------------------------------- */

// Use cached models if they already exist to avoid OverwriteModelError
const Sport       = mongoose.models.Sport       || mongoose.model('Sport', sportSchema);
const Competition = mongoose.models.Competition || mongoose.model('Competition', competitionSchema);
const Match       = mongoose.models.Match       || mongoose.model('Match', matchSchema);

module.exports = { Sport, Competition, Match };
  