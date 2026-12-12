const express = require("express");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  createSearchJob,
  getSearchJobs,
  getSearchJob,
  updateSearchJobProgress,
  cancelSearchJob,
} = require("../controllers/searchController");

const {
  getSearchResults,
} = require("../controllers/searchResultController");

const {
  retrySearchJob,
} = require("../controllers/searchRetryController");

const router = express.Router();

// Protect All Search Job Routes
router.use(
  protect,
  authorizeRoles("admin", "user")
);

// Create Validated Search Job
router.post(
  "/",
  createSearchJob
);

// Get Current User Search Jobs
router.get(
  "/",
  getSearchJobs
);

// Get Individual Search Job
router.get(
  "/:id",
  getSearchJob
);

// Block Manual Progress Updates
router.put(
  "/:id/progress",
  updateSearchJobProgress
);

// Cancel Search Job
router.put(
  "/:id/cancel",
  cancelSearchJob
);

// Get Qualified Search Results
router.get("/:id/results", getSearchResults);

router.post("/:id/retry", retrySearchJob);

module.exports = router;


