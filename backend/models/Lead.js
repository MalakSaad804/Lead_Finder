
const mongoose = require("mongoose");

// Lead Schema
const leadSchema = new mongoose.Schema(
  {
    // Business Name
    name: {
      type: String,
      required: function () {
        return this.source !== "Google Places";
      },
      default: "",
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

    // Google Place ID
    googlePlaceId: {
      type: String,
      required: function () {
        return this.source === "Google Places";
      },
      default: "",
      trim: true,
    },

    // Lead Data Source
    source: {
      type: String,
      enum: ["Manual", "Google Places"],
      default: "Manual",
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

// Prevent duplicate Google Places leads per user
leadSchema.index(
  {
    user: 1,
    googlePlaceId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      googlePlaceId: {
        $gt: "",
      },
    },
  }
);

// Lead Model
const Lead = mongoose.model("Lead", leadSchema);

module.exports = Lead;
