const express = require("express");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
  getMarkets,
  getCountryNiches,
  getAllMarkets,
  updateMarketStatus,
} = require("../controllers/marketController");

const {
  getCities,
  getCityRegions,
} = require("../controllers/cityController");

const router = express.Router();

// Get Enabled Markets (Admin and User)
router.get(
  "/",
  protect,
  authorizeRoles("admin", "user"),
  getMarkets
);

// Get All Markets (Admin Only)
router.get(
  "/admin/all",
  protect,
  authorizeRoles("admin"),
  getAllMarkets
);

// Enable or Disable Market (Admin Only)
router.patch(
  "/admin/:id/status",
  protect,
  authorizeRoles("admin"),
  updateMarketStatus
);

// Get Allowed Niches by Country
router.get(
  "/:countryCode/niches",
  protect,
  authorizeRoles("admin", "user"),
  getCountryNiches
);

// Get Cities by Country
router.get(
  "/:countryCode/cities",
  protect,
  authorizeRoles("admin", "user"),
  getCities
);

// Get States and Regions by Country
router.get(
  "/:countryCode/regions",
  protect,
  authorizeRoles("admin", "user"),
  getCityRegions
);

module.exports = router;
