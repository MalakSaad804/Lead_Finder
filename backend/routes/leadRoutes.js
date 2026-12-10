
const express = require("express");
const validateLead = require("../middleware/validateLead");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Import Controllers
const {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
} = require("../controllers/leadController");

// GET All Leads
router.get("/", protect, getLeads);

// POST New Lead
router.post("/", protect, validateLead, createLead);

// PUT Update Lead
router.put("/:id", protect, updateLead);

// DELETE Lead
router.delete("/:id", protect, deleteLead);

// Export Router
module.exports = router;
