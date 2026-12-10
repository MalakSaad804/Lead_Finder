
const mongoose = require("mongoose");

// Search History Schema
const searchHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    country: {
      type: String,
      required: true,
      trim: true,
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    niche: {
      type: String,
      required: true,
      trim: true,
    },

    totalResults: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Search History Model
const SearchHistory = mongoose.model(
  "SearchHistory",
  searchHistorySchema
);

module.exports = SearchHistory;
