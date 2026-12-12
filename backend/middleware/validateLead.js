
// Lead Validation Middleware

const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

const validateLead = (req, res, next) => {
  const {
    name,
    country,
    city,
    niche,
    googlePlaceId,
    source = "Manual",
    status,
  } = req.body || {};

  // Validate Lead Source
  if (!["Manual", "Google Places"].includes(source)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead source.",
    });
  }

  // Validate Common Required Fields
  if (
    !validText(country) ||
    !validText(city) ||
    !validText(niche)
  ) {
    return res.status(400).json({
      success: false,
      message: "Country, city and niche are required.",
    });
  }

  // Validate Google Places Lead
  if (source === "Google Places") {
    if (!validText(googlePlaceId)) {
      return res.status(400).json({
        success: false,
        message: "Google Place ID is required.",
      });
    }
  }

  // Validate Manual Lead
  if (source === "Manual") {
    if (!validText(name)) {
      return res.status(400).json({
        success: false,
        message: "Business name is required.",
      });
    }

    if (googlePlaceId) {
      return res.status(400).json({
        success: false,
        message: "Google Place ID requires Google Places source.",
      });
    }
  }

  // Validate Lead Status
  const allowedStatuses = [
    "New Lead",
    "Hot Lead",
    "Qualified",
  ];

  if (
    status !== undefined &&
    !allowedStatuses.includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead status.",
    });
  }

  // Continue to Lead Controller
  next();
};

// Export Middleware
module.exports = validateLead;
