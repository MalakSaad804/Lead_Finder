
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  searchFreeLeads,
} = require("../controllers/freeLeadController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Environment Configuration
const isDevelopment =
  process.env.NODE_ENV === "development" &&
  !process.env.RENDER;

// Rate Limit Configuration
const searchLimit = isDevelopment ? 20 : 5;

const windowMinutes = isDevelopment ? 5 : 15;

// Debugging Configuration
console.log("[Free Search Configuration]", {
  environment: process.env.NODE_ENV,
  isDevelopment,
  limit: searchLimit,
  windowMinutes,
  processId: process.pid,
});

// Free Search Rate Limiting
const freeSearchLimiter = rateLimit({
  windowMs: windowMinutes * 60 * 1000,

  limit: searchLimit,

  standardHeaders: true,

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many searches. Please try again later.",
  },
});

// Protected Free Lead Search Route
router.post(
  "/search",
  protect,
  freeSearchLimiter,
  searchFreeLeads
);

// Export Routes
module.exports = router;
