const mongoose = require("mongoose");

const globalUsageSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      unique: true,
    },

    apiRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    searchRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    detailsRequests: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "global_api_usage",
  }
);

module.exports = mongoose.model(
  "GlobalUsage",
  globalUsageSchema
);
