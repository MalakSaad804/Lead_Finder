const mongoose = require("mongoose");

const freeSearchResultSchema = new mongoose.Schema(
  {
    searchJob: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FreeSearchJob",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    businessKey: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    country: {
      type: String,
      required: true,
    },

    city: {
      type: String,
      required: true,
    },

    niche: {
      type: String,
      required: true,
    },

    source: {
      type: String,
      enum: ["Manual", "Wikidata", "Web Search"],
      required: true,
    },

    sourceUrl: {
      type: String,
      default: "",
    },

    wikidataId: {
      type: String,
      default: null,
    },

    website: {
      type: String,
      default: "",
    },

    email: { type: String, default: "", trim: true },
    emailSource: { type: String, default: null },
    businessEmails: { type: [{ _id: false, email: String, pageUrl: String, verified: { type: Boolean, default: false } }], default: [] },
    chatbotEvidenceUrl: { type: String, default: null },
    phone: {
      type: String,
      default: "",
    },

    address: {
      type: String,
      default: "",
    },

    latitude: {
      type: Number,
      min: -90,
      max: 90,
      default: null,
    },

    longitude: {
      type: Number,
      min: -180,
      max: 180,
      default: null,
    },

    whatsappFound: {
      type: Boolean,
      default: null,
    },

    whatsappNumber: {
      type: String,
      default: null,
    },

    whatsappLink: {
      type: String,
      default: null,
    },

    whatsappContacts: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    whatsappEvidenceUrl: {
      type: String,
      default: null,
    },

    whatsappVerified: {
      type: Boolean,
      default: false,
    },

    chatbotFound: {
      type: Boolean,
      default: null,
    },

    chatbotName: {
      type: String,
      default: null,
    },

    chatWidgetStatus: {
      type: String,
      enum: [
        "unknown",
        "detected",
        "not_detected_static",
      ],
      default: "unknown",
    },

    chatWidgets: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    leadScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    leadCategory: {
      type: String,
      enum: ["Hot", "Warm", "Cold", null],
      default: null,
    },

    inspectionStatus: {
      type: String,
      enum: [
        "Pending",
        "Completed",
        "Partial",
        "Failed",
        "Skipped",
      ],
      default: "Pending",
    },

    inspectionError: {
      type: String,
      default: null,
    },

    inspectedAt: {
      type: Date,
      default: null,
    },

    evidence: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate businesses within a job
freeSearchResultSchema.index(
  {
    searchJob: 1,
    businessKey: 1,
  },
  {
    unique: true,
  }
);

// User-specific search results
freeSearchResultSchema.index({
  user: 1,
  searchJob: 1,
  createdAt: 1,
});

// Inspection queue
freeSearchResultSchema.index({
  searchJob: 1,
  inspectionStatus: 1,
});

module.exports = mongoose.model(
  "FreeSearchResult",
  freeSearchResultSchema
);

