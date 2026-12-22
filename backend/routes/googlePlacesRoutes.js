
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const protect = require("../middleware/authMiddleware");

const {
  searchGooglePlaces,
  getPlaceDetails,
  inspectBusinessWebsite,
} = require("../controllers/googlePlacesController");

const router = express.Router();

// Google Places API Rate Limiter
const googlePlacesLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 30,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) => String(req.user.id),

  message: {
    success: false,
    message:
      "Too many Google Places requests. Please try again after 15 minutes.",
  },
});

// Protected Google Places Search Route
router.get(
  "/",
  protect,
  googlePlacesLimiter,
  searchGooglePlaces
);

// Protected Google Place Details Route
router.get(
  "/details/:placeId",
  protect,
  googlePlacesLimiter,
  getPlaceDetails
);

// Protected Website Inspection Route
router.post(
  "/inspect-website",
  protect,
  googlePlacesLimiter,
  inspectBusinessWebsite
);

// Export Router
module.exports = router;
