const express = require("express");
const { rateLimit } = require("express-rate-limit");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  createSearchJob,
  getAvailability,
  getSearchJobs,
  getSearchJob,
  updateSearchJobProgress,
  cancelSearchJob,
} = require("../controllers/searchController");

const {
  getSearchResults,
  getResultDetails,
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

router.get("/availability", getAvailability);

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
router.get("/:id/results/:resultId/details", rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, keyGenerator: req => String(req.user.id),
  standardHeaders: true, legacyHeaders: false,
}), getResultDetails);

router.post("/:id/retry", retrySearchJob);

module.exports = router;


