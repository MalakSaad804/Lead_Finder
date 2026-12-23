const express = require("express");
const { rateLimit } = require("express-rate-limit");

const protect = require("../middleware/authMiddleware");

const {
  importBusinessRecords,
} = require("../controllers/businessImportController");

const router = express.Router();

const importLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Import limit reached. Please try again later.",
  },
});

router.post(
  "/",
  protect,
  importLimiter,
  importBusinessRecords
);

module.exports = router;