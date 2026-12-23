
const Lead = require("../models/Lead");
const mongoose = require("mongoose");

// Normalize Search Text
const normalizeText = (value) => {
  return typeof value === "string"
    ? value.trim()
    : "";
};

// Escape Regular Expression
const escapeRegex = (value) => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// Free Business Discovery
const searchFreeBusinesses = async ({
  country,
  city,
  niche,
  userId,
  limit = 50,
} = {}) => {
  const cleanCountry = normalizeText(country);
  const cleanCity = normalizeText(city);
  const cleanNiche = normalizeText(niche);

  // Validate Search Filters
  if (!cleanCountry || !cleanCity || !cleanNiche) {
    throw new Error(
      "Country, city and niche are required."
    );
  }

  // Validate User
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Valid user ID is required.");
  }

  // Maximum 200 Businesses
  const safeLimit = Math.min(
    200,
    Math.max(1, Math.floor(Number(limit) || 50))
  );

  // Search Existing Manual Business Records
  const leads = await Lead.find({
    user: userId,

    source: "Manual",

    country: {
      $regex: `^${escapeRegex(cleanCountry)}$`,
      $options: "i",
    },

    city: {
      $regex: `^${escapeRegex(cleanCity)}$`,
      $options: "i",
    },

    niche: {
      $regex: `^${escapeRegex(cleanNiche)}$`,
      $options: "i",
    },

    website: {
      $type: "string",
      $ne: "",
    },
  })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  // Format Business Results
  const businesses = leads
    .map((lead) => ({
      id: lead._id.toString(),

      name: lead.name || "",

      country: lead.country,

      city: lead.city,

      niche: lead.niche,

      address: lead.address || "",

      phone: lead.phone || "",

      website: lead.website?.trim() || "",

      latitude: lead.latitude ?? null,

      longitude: lead.longitude ?? null,

      source: "Manual",
    }))
    .filter((business) => business.website);

  console.log(
    "Free Businesses Found:",
    businesses.length
  );

  return {
    success: true,

    total: businesses.length,

    businesses,

    nextPageToken: null,

    source: "Local Business Directory",
  };
};

// Export Service
module.exports = {
  searchFreeBusinesses,
};
