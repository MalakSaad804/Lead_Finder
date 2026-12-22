const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  _id: String, // Named region, e.g. gcc
  snapshot: { type: String, required: true },
  importedAt: { type: Date, required: true },
  countryCodes: { type: [String], required: true },
  count: { type: Number, required: true },
}, { collection: "open_catalogs" });
module.exports = mongoose.model("OpenCatalog", schema);
