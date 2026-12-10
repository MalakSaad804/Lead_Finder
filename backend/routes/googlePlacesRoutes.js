
const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
  searchGooglePlaces,
  inspectBusinessWebsite,
} = require("../controllers/googlePlacesController");

const router = express.Router();

// Protected Business Search Route
router.get("/", protect, searchGooglePlaces);

// Protected Website Inspection Route
router.post("/inspect-website", protect, inspectBusinessWebsite);

module.exports = router;
