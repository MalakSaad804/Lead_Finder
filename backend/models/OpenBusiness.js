const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  scope: { type: String, required: true },
  snapshot: { type: String, required: true },
  osmId: { type: String, required: true },
  name: { type: String, required: true },
  website: { type: String, default: "" },
  address: { type: String, default: "" },
  countryCode: { type: String, required: true },
  cityId: { type: Number, required: true },
  city: { type: String, required: true },
  cityDistanceKm: { type: Number, required: true },
  countryTagged: { type: Boolean, required: true },
  nicheCode: { type: String, enum: ["REAL_ESTATE", "CLINICS"], required: true },
  whatsappNumber: { type: String, required: true, match: /^\+[1-9]\d{7,14}$/ },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
}, { collection: "open_businesses", timestamps: true });
schema.index({ scope: 1, snapshot: 1, osmId: 1 }, { unique: true });
schema.index({ scope: 1, snapshot: 1, countryCode: 1, nicheCode: 1, cityId: 1 });
module.exports = mongoose.model("OpenBusiness", schema);
