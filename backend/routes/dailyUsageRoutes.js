const express = require("express");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  getMyDailyUsage,
  getAdminUsage,
} = require("../controllers/dailyUsageController");

const router = express.Router();

// Get Current User Daily Usage
router.get(
  "/me",
  protect,
  authorizeRoles("admin", "user"),
  getMyDailyUsage
);

router.get("/admin", protect, authorizeRoles("admin"), getAdminUsage);

module.exports = router;
