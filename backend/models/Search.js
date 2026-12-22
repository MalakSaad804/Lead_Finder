const mongoose = require("mongoose");

const searchSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Country Information
    country: {
      type: String,
      required: true,
      trim: true,
    },

    countryCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },

    // Legacy Single City Support
    city: {
      type: String,
      trim: true,
      default: "",
    },

    // Multiple City Selection
    cityIds: {
      type: [Number],
      default: [],
    },

    allCities: {
      type: Boolean,
      default: false,
    },

    admin1: {
      type: String,
      trim: true,
      default: "",
    },

    // Business Niche
    niche: {
      type: String,
      required: true,
      trim: true,
    },

    nicheCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },

    // Requested Lead Count
    requestedLeads: {
      type: Number,
      default: 50,
      min: 10,
      max: 200,
      validate: Number.isInteger,
    },

    // Search Filters
    filters: {
      whatsappConfirmedOnly: {
        type: Boolean,
        default: true,
      },

      withoutChatbotOnly: {
        type: Boolean,
        default: false,
      },

      manualWhatsAppOnly: {
        type: Boolean,
        default: false,
      },

      manualWhatsAppClaimOnly: { type: Boolean, default: false },
      noKnownChatWidgetOnly: { type: Boolean, default: false },

      websiteRequired: {
        type: Boolean,
        default: false,
      },

      excludePreviouslyExported: {
        type: Boolean,
        default: true,
      },
    },

    // Job Status
    status: {
      type: String,
      enum: [
        "pending",
        "running",
        "paused",
        "completed",
        "partial",
        "failed",
        "cancelled",
      ],
      default: "pending",
    },

    // Job Progress
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    totalCities: {
      type: Number,
      default: 0,
      min: 0,
    },

    processedCities: {
      type: Number,
      default: 0,
      min: 0,
    },

    currentCity: {
      type: String,
      default: "",
    },

    currentCityIndex: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Search Statistics
    totalLeads: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalCandidates: {
      type: Number,
      default: 0,
      min: 0,
    },

    rejectedCandidates: {
      type: Number,
      default: 0,
      min: 0,
    },

    duplicateCandidates: {
      type: Number,
      default: 0,
      min: 0,
    },

    // API Usage Tracking
    apiRequests: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Retry Management
    retryCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    maxRetries: {
      type: Number,
      default: 3,
      min: 0,
    },

    // Search Errors
    errorMessage: {
      type: String,
      default: null,
    },

    shortfallReason: {
      type: String,
      default: null,
    },

    // Internal claim token; never included in public query results.
    workerToken: { type: String, default: null, select: false },

    // Job Timestamps
    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    pausedAt: {
      type: Date,
      default: null,
    },

    lastHeartbeatAt: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
  }
);

// User Search History Index
searchSchema.index({
  user: 1,
  createdAt: -1,
});

// Background Job Queue Index
searchSchema.index({
  status: 1,
  createdAt: 1,
});

// Daily Usage Tracking Index
searchSchema.index({
  user: 1,
  status: 1,
  createdAt: 1,
});

module.exports = mongoose.model(
  "Search",
  searchSchema
);
