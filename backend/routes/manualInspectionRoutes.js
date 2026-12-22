const express = require("express");
const { rateLimit } = require("express-rate-limit");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const { createManualInspectionController } = require("../controllers/manualInspectionController");
const { inspectWebsite } = require("../services/websiteInspectorService");
const { recordWebsiteInspection } = require("../services/dailyUsageService");
const config = require("../config/searchConfig");

const router = express.Router();
const controller = createManualInspectionController({
  enabled: config.MANUAL_WEBSITE_INSPECTION_ENABLED,
  inspect: inspectWebsite,
  track: recordWebsiteInspection,
});

const userLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  keyGenerator: req => String(req.user.id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Manual inspection limit reached. Try again after 15 minutes." },
});
const instanceLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: () => "manual-inspection-instance",
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Website inspection service is busy. Try again later." },
});

router.use(protect, authorizeRoles("admin", "user"));
router.get("/availability", controller.availability);
router.post("/", userLimit, instanceLimit, controller.inspectSite);

module.exports = router;
