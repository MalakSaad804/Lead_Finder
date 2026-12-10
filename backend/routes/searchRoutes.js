
const express = require("express");

const protect = require("../middleware/authMiddleware");

const {
  createSearchJob,
  getSearchJobs,
  updateSearchJobProgress,
  cancelSearchJob,
} = require("../controllers/searchController");

const router = express.Router();

// Create Search Job
router.post("/", protect, createSearchJob);

// Get User Search Jobs
router.get("/", protect, getSearchJobs);

// Update Search Job Progress
router.put("/:id/progress", protect, updateSearchJobProgress);

// Cancel Search Job
router.put("/:id/cancel", protect, cancelSearchJob);

module.exports = router;
