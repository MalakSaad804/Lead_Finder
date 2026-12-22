const express = require("express");
const { rateLimit } = require("express-rate-limit");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const { searchFreeCatalog } = require("../controllers/freeCatalogController");
const router = express.Router();
const searchLimit = rateLimit({
  windowMs: 60 * 1000, limit: 12, keyGenerator: req => String(req.user.id),
  standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: "Too many searches. Try again in one minute." },
});
router.post("/", protect, authorizeRoles("admin", "user"), searchLimit, searchFreeCatalog);
module.exports = router;
