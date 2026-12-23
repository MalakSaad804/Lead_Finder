
const mongoose = require("mongoose");

// Published WhatsApp Contact Schema
const whatsappContactSchema = new mongoose.Schema(
  {
    number: {
      type: String,
      required: true,
      trim: true,
      match: /^\+[1-9]\d{7,14}$/,
    },

    link: {
      type: String,
      default: "",
    },

    pageUrl: {
      type: String,
      default: "",
    },

    source: {
      type: String,
      default: "published_link",
    },

    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

// Business Phone Evidence Schema
const businessPhoneSchema = new mongoose.Schema(
  {
    number: {
      type: String,
      required: true,
      trim: true,
    },

    pageUrl: {
      type: String,
      default: "",
    },

    source: {
      type: String,
      default: "",
    },

    countryContext: {
      type: String,
      default: null,
    },

    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

// Business Address Evidence Schema
const businessAddressSchema = new mongoose.Schema(
  {
    address: {
      type: String,
      required: true,
      trim: true,
    },

    pageUrl: {
      type: String,
      default: "",
    },

    source: {
      type: String,
      default: "",
    },

    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

// Business Location Evidence Schema
const businessLocationSchema = new mongoose.Schema(
  {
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

    pageUrl: {
      type: String,
      default: "",
    },

    source: {
      type: String,
      default: "",
    },

    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

// Main Lead Schema
const leadSchema = new mongoose.Schema(
  {
    // =====================================
    // 1. Business Information
    // =====================================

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

    // =====================================
    // 2. Business Contact Information
    // =====================================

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

    businessPhones: {
      type: [businessPhoneSchema],
      default: [],
    },

    businessAddresses: {
      type: [businessAddressSchema],
      default: [],
    },

    phoneSource: {
      type: String,
      default: null,
    },

    addressSource: {
      type: String,
      default: null,
    },

    contactVerified: {
      type: Boolean,
      default: false,
    },

    // =====================================
    // 3. Business Location
    // =====================================

    latitude: {
      type: Number,
      default: null,
      min: -90,
      max: 90,
    },

    longitude: {
      type: Number,
      default: null,
      min: -180,
      max: 180,
    },

    mapLink: {
      type: String,
      default: "",
      trim: true,
    },

    businessLocations: {
      type: [businessLocationSchema],
      default: [],
    },

    locationSource: {
      type: String,
      default: null,
    },

    // =====================================
    // 4. Google Place ID
    // =====================================

    googlePlaceId: {
      type: String,
      required: function () {
        return this.source === "Google Places";
      },
      default: "",
      trim: true,
    },

    // =====================================
    // 5. Wikidata Business ID
    // =====================================

    wikidataId: {
      type: String,
      required: function () {
        return this.source === "Wikidata";
      },
      default: "",
      trim: true,

      validate: {
        validator: function (value) {
          return !value || /^Q[1-9]\d*$/.test(value);
        },
        message: "Invalid Wikidata business ID!",
      },
    },

    // =====================================
    // 6. Business Discovery Source
    // =====================================

    source: {
      type: String,
      enum: [
        "Manual",
        "Google Places",
        "Wikidata",
      ],
      default: "Manual",
    },

    sourceUrl: {
      type: String,
      default: "",
      trim: true,
    },

    identityVerified: {
      type: Boolean,
      default: false,
    },

    // =====================================
    // 7. WhatsApp Information
    // =====================================

    whatsappFound: {
      type: Boolean,
      default: null,
    },

    whatsappNumber: {
      type: String,
      default: null,
      trim: true,
    },

    whatsappLink: {
      type: String,
      default: null,
    },

    whatsappContacts: {
      type: [whatsappContactSchema],
      default: [],
    },

    whatsappSource: {
      type: String,
      default: null,
    },

    whatsappEvidenceUrl: {
      type: String,
      default: null,
    },

    whatsappVerified: {
      type: Boolean,
      default: false,
    },

    whatsappType: {
      type: String,
      default: "unknown",
    },

    whatsappTypeVerified: {
      type: Boolean,
      default: false,
    },

    whatsappOperationClaim: {
      type: String,
      default: "unknown",
    },

    whatsappClaimExcerpt: {
      type: String,
      default: null,
    },

    // =====================================
    // 8. Chatbot Information
    // =====================================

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
      default: "unknown",
    },

    // =====================================
    // 9. Lead Qualification
    // =====================================

    leadScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    leadCategory: {
      type: String,
      enum: ["Hot", "Warm", "Cold", null],
      default: null,
    },

    // =====================================
    // 10. Website Inspection
    // =====================================

    inspectionStatus: {
      type: String,
      enum: [
        "Not inspected",
        "Pending",
        "Completed",
        "Partial",
        "Failed",
        "Skipped",
      ],
      default: "Not inspected",
    },

    inspectionError: {
      type: String,
      default: null,
    },

    inspectedAt: {
      type: Date,
      default: null,
    },

    // =====================================
    // 11. Lead Management Status
    // =====================================

    status: {
      type: String,
      enum: [
        "New Lead",
        "Hot Lead",
        "Qualified",
      ],
      default: "New Lead",
    },

    // =====================================
    // 12. Lead Owner
    // =====================================

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",

      required: function () {
        return this.source === "Wikidata";
      },
    },
  },
  {
    timestamps: true,
  }
);

// =====================================
// Prevent Duplicate Google Places Leads
// =====================================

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

// =====================================
// Prevent Duplicate Wikidata Leads
// =====================================

leadSchema.index(
  {
    user: 1,
    wikidataId: 1,
  },
  {
    unique: true,

    partialFilterExpression: {
      source: "Wikidata",

      wikidataId: {
        $gt: "",
      },
    },
  }
);

// =====================================
// Improve User Lead Query Performance
// =====================================

leadSchema.index({
  user: 1,
  createdAt: -1,
});

// Lead Model
const Lead = mongoose.model("Lead", leadSchema);

module.exports = Lead;
