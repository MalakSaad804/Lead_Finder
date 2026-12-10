
const mongoose = require("mongoose");

// Export History Schema
const exportHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    fileType: {
      type: String,
      enum: ["CSV", "XLSX"],
      required: true,
    },

    totalLeads: {
      type: Number,
      default: 0,
    },

    // IDs of leads included in this export
    leadIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Export History Model
const ExportHistory = mongoose.model(
  "ExportHistory",
  exportHistorySchema
);

module.exports = ExportHistory;
