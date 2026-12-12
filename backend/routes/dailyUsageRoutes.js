const express = require("express");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  getMyDailyUsage,
} = require("../controllers/dailyUsageController");

const router = express.Router();

// Get Current User Daily Usage
router.get(
  "/me",
  protect,
  authorizeRoles("admin", "user"),
  getMyDailyUsage
);

module.exports = router;
