
const Lead = require("../models/Lead");

const {
  searchGooglePlaces: fetchGooglePlaces,
  getGooglePlaceDetails,
} = require("../services/googlePlacesService");

const {
  inspectWebsite,
} = require("../services/websiteInspectorService");

// Google Places Pagination Settings
const DEFAULT_LIMIT = 20;

// Validate Text
const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

// Main Google Places Search Controller
const searchGooglePlaces = async (req, res) => {
  try {
    let {
      country,
      city,
      niche,
      pageToken,
    } = req.query;

    res.set("Cache-Control", "no-store");

    // Validate Search Filters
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

    country = country.trim();
    city = city.trim();
    niche = niche.trim();

    // Validate Page Number
    const pageValue = req.query.page ?? "1";

    if (
      typeof pageValue !== "string" ||
      !/^\d+$/.test(pageValue) ||
      !Number.isSafeInteger(Number(pageValue)) ||
      Number(pageValue) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be a positive number.",
      });
    }

    const page = Number(pageValue);

    // Validate Google Places Page Token
    if (
      pageToken !== undefined &&
      !validText(pageToken)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination token.",
      });
    }

    if (page > 1 && !pageToken) {
      return res.status(400).json({
        success: false,
        message:
          "Page token is required for the next page.",
      });
    }

    // Fetch Businesses from Google Places API
    const result = await fetchGooglePlaces({
      country,
      city,
      niche,
      pageToken,
    });

    if (!Array.isArray(result?.businesses)) {
      throw new Error(
        "Invalid Google Places API response."
      );
    }

    // Remove Duplicate Google Place IDs
    const uniqueBusinesses = new Map();

    for (const business of result.businesses) {
      if (!business.id || !business.name) {
        continue;
      }

      if (!uniqueBusinesses.has(business.id)) {
        uniqueBusinesses.set(business.id, {
          ...business,

          googlePlaceId: business.id,

          source: "Google Places",
        });
      }
    }

    const businesses = Array.from(
      uniqueBusinesses.values()
    );

    const nextPageToken =
      result.nextPageToken || null;

    console.log(
      "Google Places Results:",
      businesses.length
    );

    console.log(
      "Returning Google Places Page:",
      page
    );

    // Return Search Results
    return res.status(200).json({
      success: true,

      message:
        "Google Places businesses retrieved successfully.",

      source: "Google Places",

      filters: {
        country,
        city,
        niche,
      },

      pagination: {
        page,

        limit: DEFAULT_LIMIT,

        total: null,

        totalPages: null,

        returnedResults: businesses.length,

        nextPageToken,

        hasNextPage: Boolean(nextPageToken),

        hasPrevPage: page > 1,
      },

      total: businesses.length,

      data: businesses,
    });

  } catch (error) {
    console.error(
      "Google Places Search Error:",
      error.message
    );

    return res.status(500).json({
      success: false,

      message:
        error.message ||
        "Unable to fetch Google Places businesses.",
    });
  }
};

// Get Saved Google Place Details Controller
const getPlaceDetails = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    // Check Authentication
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Please login again.",
      });
    }

    const { placeId } = req.params;

    // Validate Google Place ID
    if (
      !validText(placeId) ||
      placeId.length > 1024 ||
      !/^[A-Za-z0-9_-]+$/.test(placeId.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid Google Place ID is required.",
      });
    }

    const cleanPlaceId = placeId.trim();

    // Verify Saved Lead Ownership
    const savedLead = await Lead.findOne({
      user: req.user.id,

      googlePlaceId: cleanPlaceId,

      source: "Google Places",
    }).select("_id");

    // Prevent Unauthorized Place Details Requests
    if (!savedLead) {
      return res.status(404).json({
        success: false,

        message:
          "This Google Places lead was not found in your account.",
      });
    }

    // Fetch Live Google Place Details
    const business = await getGooglePlaceDetails(
      cleanPlaceId
    );

    if (!business?.id) {
      throw new Error(
        "Invalid Google Place Details response."
      );
    }

    console.log(
      "Saved Google Place Details Retrieved Successfully"
    );

    // Return Details Without Saving Google Data
    return res.status(200).json({
      success: true,

      message:
        "Business details retrieved successfully.",

      source: "Google Places",

      data: business,
    });

  } catch (error) {
    console.error(
      "Google Place Details Error:",
      error.message
    );

    return res.status(500).json({
      success: false,

      message:
        error.message ||
        "Unable to retrieve business details.",
    });
  }
};

// Inspect Business Website Controller
const inspectBusinessWebsite = async (req, res) => {
  try {
    let { website } = req.body || {};

    // Validate Website
    if (!validText(website)) {
      return res.status(400).json({
        success: false,
        message: "Website URL is required.",
      });
    }

    website = website.trim();

    // Add HTTPS if Protocol Is Missing
    if (!/^https?:\/\//i.test(website)) {
      website = `https://${website}`;
    }

    const parsedUrl = new URL(website);

    // Basic Public URL Validation
    if (
      !["http:", "https:"].includes(
        parsedUrl.protocol
      ) ||
      !parsedUrl.hostname ||
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname.endsWith(".local") ||
      parsedUrl.hostname === "127.0.0.1" ||
      parsedUrl.hostname === "::1" ||
      parsedUrl.hostname === "[::1]" ||
      parsedUrl.hostname.startsWith("192.168.") ||
      parsedUrl.hostname.startsWith("10.")
    ) {
      return res.status(400).json({
        success: false,

        message:
          "Please provide a valid public website URL.",
      });
    }

    // Inspect Website Using Playwright
    const result = await inspectWebsite(website);

    return res.status(200).json(result);

  } catch (error) {
    console.error(
      "Website Inspection Error:",
      error.message
    );

    return res.status(400).json({
      success: false,

      message: "Unable to inspect this website.",
    });
  }
};

// Export Controllers
module.exports = {
  searchGooglePlaces,
  getPlaceDetails,
  inspectBusinessWebsite,
};
