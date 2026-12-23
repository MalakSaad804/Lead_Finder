const express = require("express");
const { rateLimit } = require("express-rate-limit");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  getAvailability,
  startFreeSearch,
  getFreeSearch,
  getFreeSearchHistory,
  cancelFreeSearch,
} = require("../controllers/freeSearchJobController");

const router = express.Router();

// Authentication and role protection
router.use(protect, authorizeRoles("admin", "user"));

// Limit new background searches
const startSearchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,

  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user._id || req.user.id),

  message: {
    success: false,
    message:
      "Too many search requests. Please try again later.",
  },
});

// Prevent excessive progress polling
const progressLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,

  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user._id || req.user.id),

  message: {
    success: false,
    message: "Too many progress requests.",
  },
});

// Worker availability
router.get("/availability", getAvailability);

// Search history
router.get("/history", getFreeSearchHistory);

// Start background search
router.post("/", startSearchLimiter, startFreeSearch);

// Get search progress and results
router.get("/:id", progressLimiter, getFreeSearch);

// Cancel search
router.patch("/:id/cancel", cancelFreeSearch);

module.exports = router;