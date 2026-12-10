
const express = require("express");
const router = express.Router();

const {
  createSearchHistory,
  getSearchHistory,
} = require("../controllers/searchHistoryController");

const protect = require("../middleware/authMiddleware");

// Create Search History
router.post("/", protect, createSearchHistory);

// Get User Search History
router.get("/", protect, getSearchHistory);

module.exports = router;
