
const mongoose = require("mongoose");

// Country-Niche Matrix Schema
const countryNicheSchema = new mongoose.Schema(
  {
    country: {
      type: String,
      required: true,
      trim: true,
    },

    countryCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{2}$/,
    },

    niche: {
      type: String,
      required: true,
      trim: true,
    },

    nicheCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    enabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "country_niches",
  }
);

// Prevent Duplicate Country-Niche Combinations
countryNicheSchema.index(
  {
    countryCode: 1,
    nicheCode: 1,
  },
  {
    unique: true,
  }
);

// Create Model
const CountryNiche = mongoose.model(
  "CountryNiche",
  countryNicheSchema
);

module.exports = CountryNiche;
