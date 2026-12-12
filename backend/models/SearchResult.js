const mongoose = require("mongoose");

const searchResultSchema = new mongoose.Schema(
  {
    searchJob: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Search",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    googlePlaceId: {
      type: String,
      required: true,
      trim: true,
    },

    country: {
      type: String,
      required: true,
    },

    countryCode: {
      type: String,
      required: true,
    },

    city: {
      type: String,
      required: true,
    },

    geonameId: {
      type: Number,
      required: true,
    },

    niche: {
      type: String,
      required: true,
    },

    qualificationStatus: {
      type: String,
      enum: [
        "pending",
        "qualified",
        "rejected",
      ],
      default: "pending",
    },

    savedToMyLeads: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: "search_results",
  }
);

// Prevent duplicate businesses within a search job
searchResultSchema.index(
  {
    searchJob: 1,
    googlePlaceId: 1,
  },
  {
    unique: true,
  }
);

// User result retrieval
searchResultSchema.index({
  user: 1,
  searchJob: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "SearchResult",
  searchResultSchema
);
