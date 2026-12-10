
const express = require("express");
const router = express.Router();

const {
  createExportHistory,
  getExportHistory,
  getExportedLeadIds,
} = require("../controllers/exportHistoryController");

const protect = require("../middleware/authMiddleware");

// Create Export History
router.post("/", protect, createExportHistory);

// Get Already Exported Lead IDs
router.get("/exported-leads", protect, getExportedLeadIds);

// Get User Export History
router.get("/", protect, getExportHistory);

module.exports = router;
