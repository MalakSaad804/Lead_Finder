const mongoose = require("mongoose");

const citySchema = new mongoose.Schema(
  {
    geonameId: {
      type: Number,
      required: true,
      unique: true,
    },

    countryCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{2}$/,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    admin1: {
      type: String,
      trim: true,
      default: "",
    },

    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },

    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },

    population: {
      type: Number,
      default: 0,
      min: 0,
    },

    enabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "cities",
  }
);

// City Search Index
citySchema.index({
  countryCode: 1,
  enabled: 1,
  name: 1,
});

// State and Region Filter Index
citySchema.index({
  countryCode: 1,
  admin1: 1,
});

module.exports = mongoose.model(
  "City",
  citySchema
);
