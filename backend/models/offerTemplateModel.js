const mongoose = require("mongoose");
const { Schema } = mongoose;

const offerTemplateSchema = new Schema({
  category: { type: String, enum: ["gold","diamond"], required: true },
  count:    { type: Number, required: true, min: 1 }
}, { timestamps: true });

module.exports = mongoose.model("OfferTemplate", offerTemplateSchema);
