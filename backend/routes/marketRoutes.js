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


router.get(
  "/:countryCode/free-cities",
  protect,
  authorizeRoles("admin", "user"),
  async (req,res) => {
    const {
      getFreeCityCatalog,
      countryInfo
    } = require("../services/nearbyCityService");

    const code = String(
      req.params.countryCode || ""
    ).toUpperCase();

    if (!/^[A-Z]{2}$/.test(code) || !countryInfo(code)) {
      return res.status(400).json({
        success:false,
        message:"Invalid country code."
      });
    }

    try {
      const data = await getFreeCityCatalog(code);

      return res.json({
        success:true,
        source:"GeoNames",
        totalCities:data.length,
        data
      });
    } catch {
      return res.status(503).json({
        success:false,
        message:"City catalog temporarily unavailable."
      });
    }
  }
);

module.exports = router;
