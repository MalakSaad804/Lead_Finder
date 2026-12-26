const express = require("express");
const mongoose = require("mongoose");
const Lead = require("../models/Lead");
const FollowUp = require("../models/LeadFollowUp");
const auth = require("../middleware/authMiddleware");

const protect = typeof auth === "function" ? auth : auth.protect;

if (typeof protect !== "function") {
  throw new Error("Authentication middleware unavailable.");
}

const router = express.Router();

router.use(protect);

router.use((req, res, next) => {
  req.ownerId = req.user?._id || req.user?.id;

  if (!mongoose.isValidObjectId(req.ownerId)) {
    return res.status(401).json({ message: "Authentication required." });
  }

  next();
});

router.get("/", async (req, res) => {
  try {
    const tasks = await FollowUp.find({ user: req.ownerId })
      .sort({ dueAt: 1 })
      .limit(500)
      .lean();

    res.json({ success: true, tasks });
  } catch {
    res.status(500).json({ message: "Unable to load follow-ups." });
  }
});

router.post("/", async (req, res) => {
  try {
    const { leadId, dueAt, note = "" } = req.body;
    const date = new Date(dueAt);

    if (
      !mongoose.isValidObjectId(leadId) ||
      !dueAt ||
      Number.isNaN(date.getTime()) ||
      typeof note !== "string" ||
      note.length > 500
    ) {
      return res.status(400).json({ message: "Invalid follow-up details." });
    }

    const lead = await Lead.findOne({
      _id: leadId,
      user: req.ownerId
    });

    if (!lead) {
      return res.status(404).json({ message: "Lead not found." });
    }

    const task = await FollowUp.create({
      user: req.ownerId,
      lead: lead._id,
      businessName: lead.name || "Saved business",
      dueAt: date,
      note: note.trim()
    });

    res.status(201).json({ success: true, task });
  } catch {
    res.status(500).json({ message: "Unable to create follow-up." });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !["open", "done"].includes(req.body.status)
    ) {
      return res.status(400).json({ message: "Invalid request." });
    }

    const task = await FollowUp.findOneAndUpdate(
      { _id: req.params.id, user: req.ownerId },
      { $set: { status: req.body.status } },
      { returnDocument: "after", runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ message: "Follow-up not found." });
    }

    res.json({ success: true, task });
  } catch {
    res.status(500).json({ message: "Unable to update follow-up." });
  }
});

module.exports = router;
