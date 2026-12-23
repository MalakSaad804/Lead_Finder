const mongoose = require("mongoose");
const Lead = require("../models/Lead");

const MAX_IMPORT_LIMIT = 200;

// Normalize Text
function normalizeText(value) {
  return typeof value === "string"
    ? value.trim()
    : "";
}

// Escape Regular Expression
function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

// Validate Website URL
function normalizeWebsite(value) {
  try {
    let website = normalizeText(value);

    if (!website) return "";

    if (!/^https?:\/\//i.test(website)) {
      website = `https://${website}`;
    }

    const url = new URL(website);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      url.search
    ) {
      return "";
    }

    url.hash = "";

    return url.href;
  } catch {
    return "";
  }
}

// Validate Coordinates
function normalizeCoordinate(value, min, max) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) &&
    number >= min &&
    number <= max
    ? number
    : null;
}

// Import Business Records
async function importBusinesses({
  businesses,
  country,
  city,
  niche,
  userId,
  authorized = false,
} = {}) {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Valid user ID is required.");
  }

  if (authorized !== true) {
    throw new Error(
      "Business data import and inspection permission is required."
    );
  }

  const cleanCountry = normalizeText(country);
  const cleanCity = normalizeText(city);
  const cleanNiche = normalizeText(niche);

  if (!cleanCountry || !cleanCity || !cleanNiche) {
    throw new Error(
      "Country, city and niche are required."
    );
  }

  if (!Array.isArray(businesses) || !businesses.length) {
    throw new Error("Business records are required.");
  }

  if (businesses.length > MAX_IMPORT_LIMIT) {
    throw new Error(
      `Maximum ${MAX_IMPORT_LIMIT} businesses per import.`
    );
  }

  const results = {
    imported: 0,
    duplicates: 0,
    invalid: 0,
    failed: 0,
    businesses: [],
    errors: [],
  };

  // Process Business Records
  for (const business of businesses) {
    const name = normalizeText(business?.name);

    const website = normalizeWebsite(
      business?.website
    );

    if (!name || !website) {
      results.invalid++;

      results.errors.push({
        name: name || "Unknown Business",
        message: "Valid business name and website required.",
      });

      continue;
    }

    try {
      // Duplicate Detection
      const existingLead = await Lead.findOne({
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

        name: {
          $regex: `^${escapeRegex(name)}$`,
          $options: "i",
        },
      });

      if (existingLead) {
        results.duplicates++;
        continue;
      }

      // Save Business in MongoDB
      const lead = await Lead.create({
        name,

        country: cleanCountry,
        city: cleanCity,
        niche: cleanNiche,

        address: normalizeText(business.address),

        phone: normalizeText(business.phone),

        website,

        latitude: normalizeCoordinate(
          business.latitude,
          -90,
          90
        ),

        longitude: normalizeCoordinate(
          business.longitude,
          -180,
          180
        ),

        source: "Manual",

        status: "New Lead",

        user: userId,
      });

      results.imported++;

      results.businesses.push({
        id: lead._id.toString(),
        name: lead.name,
        website: lead.website,
        country: lead.country,
        city: lead.city,
        niche: lead.niche,
      });

      console.log(
        "[Business Import] Saved:",
        lead.name
      );

    } catch (error) {
      results.failed++;

      results.errors.push({
        name,
        message: "Unable to save business record.",
      });

      console.error(
        "[Business Import Error]",
        error.message
      );
    }
  }

  return {
    success: results.failed === 0 &&
      results.invalid === 0,

    totalReceived: businesses.length,

    ...results,

    source: "Local Business Directory",

    message: "Business import finished.",
  };
}

module.exports = {
  importBusinesses,
};