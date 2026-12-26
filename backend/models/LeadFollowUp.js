const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  lead: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Lead",
    required: true
  },
  businessName: {
    type: String,
    required: true
  },
  dueAt: {
    type: Date,
    required: true
  },
  note: {
    type: String,
    maxlength: 500,
    default: ""
  },
  status: {
    type: String,
    enum: ["open", "done"],
    default: "open"
  }
}, { timestamps: true });

schema.index({ user: 1, dueAt: 1 });

module.exports = mongoose.model("LeadFollowUp", schema);
