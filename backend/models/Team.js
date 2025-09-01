// models/Team.js
const mongoose = require("mongoose");

const { Schema } = mongoose;

const NamesSchema = new Schema(
  { short: String, medium: String, long: String },
  { _id: false }
);

const ColorsSchema = new Schema(
  {
    primary: String,
    primaryContrast: String,
    secondary: String,
    secondaryContrast: String,
  },
  { _id: false }
);

const TeamSchema = new Schema(
  {
    sportID: { type: String, index: true },
    leagueID: { type: String, index: true },
    teamID: { type: String, unique: true, index: true, required: true },
    names: NamesSchema,
    colors: ColorsSchema,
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

TeamSchema.statics.upsertMany = async function upsertMany(shapedTeams = []) {
  if (!shapedTeams.length) return { upserted: 0 };
  const ops = shapedTeams.map((t) => ({
    updateOne: {
      filter: { teamID: t.teamID },
      update: { $set: t },
      upsert: true,
    },
  }));
  await this.bulkWrite(ops, { ordered: false });
  return { upserted: ops.length };
};

module.exports = mongoose.models.Team || mongoose.model("Team", TeamSchema);
