
const mongoose = require("mongoose");

// Lead Schema
const leadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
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

    // Business Contact Information
    address: {
      type: String,
      default: "",
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    website: {
      type: String,
      default: "",
      trim: true,
    },

    // Business Location
    latitude: {
      type: Number,
      default: null,
    },

    longitude: {
      type: Number,
      default: null,
    },

    mapLink: {
      type: String,
      default: "",
      trim: true,
    },

    // OpenStreetMap ID
    osmId: {
      type: String,
      default: "",
      trim: true,
    },

    // Lead Status
    status: {
      type: String,
      enum: ["New Lead", "Hot Lead", "Qualified"],
      default: "New Lead",
    },

    // User who created this lead
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

// Lead Model
const Lead = mongoose.model("Lead", leadSchema);

module.exports = Lead;
