// models/Event.js
const mongoose = require("mongoose");

const { Schema } = mongoose;

const toNumber = (v) =>
  v === null || v === undefined || v === "" ? undefined : Number(v);

const NamesSchema = new Schema(
  { short: String, medium: String, long: String },
  { _id: false }
);

const TeamSideSchema = new Schema(
  { teamID: { type: String, index: true }, names: NamesSchema },
  { _id: false }
);

const MarketSchema = new Schema(
  {
    oddID: { type: String, index: true },
    side: { type: String, default: null },
    openOdds: { type: Number, set: toNumber },
    liveOdds: { type: Number, set: toNumber },
    closeOdds: { type: Number, set: toNumber },
    closeOverUnder: { type: Number, set: toNumber },
    score: { type: Number, set: toNumber },
  },
  { _id: false }
);

const EventSchema = new Schema(
  {
    eventID: { type: String, unique: true, index: true, required: true },
    sportID: { type: String, index: true },
    leagueID: { type: String, index: true },
    status: {
      started: { type: Boolean, default: false, index: true },
      finalized: { type: Boolean, default: false, index: true },
      startsAt: { type: Date, index: true },
    },
    teams: { home: TeamSideSchema, away: TeamSideSchema },
    markets: [MarketSchema],
    raw: { type: Schema.Types.Mixed, select: false },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id;
        delete ret._id;
        return ret;
      },
    },
  }
);

EventSchema.index({ leagueID: 1, "status.startsAt": 1 });
EventSchema.index({ sportID: 1, "status.startsAt": 1 });
EventSchema.index({ "teams.home.teamID": 1 });
EventSchema.index({ "teams.away.teamID": 1 });
EventSchema.index({ "markets.oddID": 1 });

EventSchema.statics.upsertMany = async function upsertMany(shapedEvents = []) {
  if (!shapedEvents.length) return { upserted: 0 };
  const ops = shapedEvents.map((e) => ({
    updateOne: {
      filter: { eventID: e.eventID },
      update: { $set: e },
      upsert: true,
    },
  }));
  await this.bulkWrite(ops, { ordered: false });
  return { upserted: ops.length };
};

EventSchema.methods.marketByOddID = function (oddID) {
  if (!oddID || !Array.isArray(this.markets)) return undefined;
  return this.markets.find((m) => m.oddID === oddID);
};

module.exports = mongoose.models.Event || mongoose.model("Event", EventSchema);
