const mongoose = require("mongoose");

const freeSearchJobSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    country: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    niche: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    preferWhatsApp: { type: Boolean, default: false },
    locationMode: { type: String, enum: ["exact","nearby","smart"], default: "exact" },
    searchedCities: { type: [String], default: [] },
    coverageNote: { type: String, default: "" },

    requestedLeads: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
      validate: Number.isInteger,
      default: 10,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "running",
        "cancelling",
        "completed",
        "partial",
        "failed",
        "cancelled",
      ],
      default: "pending",
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    totalBusinesses: {
      type: Number,
      default: 0,
    },

    inspectedBusinesses: {
      type: Number,
      default: 0,
    },

    whatsappLeads: {
      type: Number,
      default: 0,
    },

    chatbotLeads: {
      type: Number,
      default: 0,
    },

    failedInspections: {
      type: Number,
      default: 0,
    },

    currentBusiness: {
      type: String,
      default: "",
    },

    errorMessage: {
      type: String,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    lastHeartbeatAt: {
      type: Date,
      default: null,
    },

    workerToken: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

// User search history index
freeSearchJobSchema.index({
  user: 1,
  createdAt: -1,
});

// Background worker queue index
freeSearchJobSchema.index({
  status: 1,
  createdAt: 1,
});

// Prevent multiple active searches per user
freeSearchJobSchema.index(
  {
    user: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      status: {
        $in: [
          "pending",
          "running",
          "cancelling",
        ],
      },
    },

    name: "one_active_free_search_per_user_v2",
  }
);

module.exports = mongoose.model(
  "FreeSearchJob",
  freeSearchJobSchema
);