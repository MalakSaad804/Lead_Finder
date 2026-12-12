const mongoose = require("mongoose");

const dailyUsageSchema = new mongoose.Schema(
  {
    // User Reference
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Usage Date (UTC)
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    // Total Search Jobs
    searchJobs: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Total Google API Requests
    apiRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Google Places Search Requests
    searchRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Google Place Details Requests
    detailsRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Website Inspection Requests
    websiteInspections: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Generated Qualified Leads
    generatedLeads: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Reserved Lead Capacity
    reservedLeads: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Failed API Requests
    failedRequests: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "daily_usage",
  }
);

// One Usage Record Per User Per Day
dailyUsageSchema.index(
  {
    user: 1,
    date: 1,
  },
  {
    unique: true,
  }
);

// Admin Daily Usage Reporting
dailyUsageSchema.index({
  date: 1,
});

module.exports = mongoose.model(
  "DailyUsage",
  dailyUsageSchema
);
