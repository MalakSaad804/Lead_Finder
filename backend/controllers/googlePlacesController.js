
const {
  searchOpenStreetMap,
} = require("../services/openStreetMapService");

const {
  inspectWebsite,
} = require("../services/websiteInspectorService");

// Maximum unique leads allowed in one search
const MAX_RESULTS = 200;

// Pagination settings
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// Normalize text for duplicate checking
const normalizeText = (value = "") => {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

// Normalize phone number
const normalizePhone = (phone = "") => {
  return phone.replace(/\D/g, "");
};

// Calculate distance between two coordinates
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const toRadians = (degree) => (degree * Math.PI) / 180;

  const earthRadius = 6371000;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const c =
    2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadius * c;
};

// Check duplicate businesses
const isDuplicateBusiness = (first, second) => {
  const sameName =
    normalizeText(first.name) ===
    normalizeText(second.name);

  if (!sameName) return false;

  const firstPhone = normalizePhone(first.phone);
  const secondPhone = normalizePhone(second.phone);

  const firstAddress = normalizeText(first.address);
  const secondAddress = normalizeText(second.address);

  if (
    firstPhone &&
    secondPhone &&
    firstPhone === secondPhone
  ) {
    return true;
  }

  if (
    firstAddress &&
    secondAddress &&
    firstAddress === secondAddress
  ) {
    return true;
  }

  if (
    firstPhone &&
    secondPhone &&
    firstPhone !== secondPhone
  ) {
    return false;
  }

  const distance = calculateDistance(
    first.latitude,
    first.longitude,
    second.latitude,
    second.longitude
  );

  return distance <= 100;
};

// Merge duplicate business information
const mergeBusinessData = (existing, incoming) => {
  return {
    ...existing,

    address:
      existing.address || incoming.address,

    website:
      existing.website || incoming.website,

    phone:
      existing.phone || incoming.phone,
  };
};

// Main Search Controller
const searchGooglePlaces = async (req, res) => {
  try {
    const { country, city, niche } = req.query;

    // Validate search parameters
    if (
      typeof country !== "string" ||
      !country.trim() ||
      typeof city !== "string" ||
      !city.trim() ||
      typeof niche !== "string" ||
      !niche.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Country, city and niche are required.",
      });
    }

    // Pagination parameters
    const pageValue = req.query.page ?? "1";
    const limitValue = req.query.limit ?? String(DEFAULT_LIMIT);

    if (
      typeof pageValue !== "string" ||
      !/^\d+$/.test(pageValue) ||
      Number(pageValue) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be a positive number.",
      });
    }

    if (
      typeof limitValue !== "string" ||
      !/^\d+$/.test(limitValue) ||
      Number(limitValue) < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Limit must be a positive number.",
      });
    }

    const page = Number(pageValue);

    const limit = Math.min(
      Number(limitValue),
      MAX_LIMIT
    );

    // Search businesses
    const businesses = await searchOpenStreetMap({
      country,
      city,
      niche,
    });

    // Clean and format business data
    const cleanedBusinesses = businesses
      .map((place) => {
        const tags = place.tags || {};

        const latitude =
          place.lat ?? place.center?.lat;

        const longitude =
          place.lon ?? place.center?.lon;

        const name = (
          tags.name ||
          tags["name:en"] ||
          ""
        ).trim();

        const address = (
          tags["addr:full"] ||
          [
            tags["addr:housenumber"],
            tags["addr:street"],
            tags["addr:place"],
            tags["addr:neighbourhood"],
            tags["addr:suburb"],
            tags["addr:district"],
            tags["addr:city"],
            tags["addr:state"],
          ]
            .filter(Boolean)
            .join(", ")
        ).trim();

        const validLatitude = Number(latitude);
        const validLongitude = Number(longitude);

        const mapLink =
          Number.isFinite(validLatitude) &&
          Number.isFinite(validLongitude) &&
          validLatitude >= -90 &&
          validLatitude <= 90 &&
          validLongitude >= -180 &&
          validLongitude <= 180
            ? `https://www.openstreetmap.org/?mlat=${validLatitude}&mlon=${validLongitude}#map=18/${validLatitude}/${validLongitude}`
            : "";

        return {
          id: place.id,
          name,

          address: address || "Address not listed",

          website: (
            tags.website ||
            tags["contact:website"] ||
            ""
          ).trim(),

          phone: (
            tags.phone ||
            tags["contact:phone"] ||
            ""
          ).trim(),

          latitude: validLatitude,
          longitude: validLongitude,

          mapLink,
        };
      })

      .filter((business) => {
        return (
          business.name &&
          Number.isFinite(business.latitude) &&
          Number.isFinite(business.longitude) &&
          business.latitude >= -90 &&
          business.latitude <= 90 &&
          business.longitude >= -180 &&
          business.longitude <= 180
        );
      });

    // Smart duplicate detection
    const uniqueBusinesses = [];

    for (const business of cleanedBusinesses) {
      const existingIndex = uniqueBusinesses.findIndex(
        (existing) =>
          isDuplicateBusiness(existing, business)
      );

      if (existingIndex !== -1) {
        uniqueBusinesses[existingIndex] =
          mergeBusinessData(
            uniqueBusinesses[existingIndex],
            business
          );
      } else {
        uniqueBusinesses.push(business);
      }
    }

    // Maximum 200 unique leads
    const finalBusinesses =
      uniqueBusinesses.slice(0, MAX_RESULTS);

    // Pagination
    const total = finalBusinesses.length;

    const totalPages = Math.ceil(total / limit);

    const startIndex = (page - 1) * limit;

    const endIndex = startIndex + limit;

    const paginatedBusinesses =
      finalBusinesses.slice(startIndex, endIndex);

    return res.status(200).json({
      success: true,

      filters: {
        country: country.trim(),
        city: city.trim(),
        niche: niche.trim(),
      },

      pagination: {
        page,
        limit,
        total,
        totalPages,
        maxResults: MAX_RESULTS,

        hasNextPage: page < totalPages,
        hasPrevPage: page > 1 && total > 0,
      },

      total: paginatedBusinesses.length,

      data: paginatedBusinesses,
    });

  } catch (error) {
    console.error(
      "Business Search Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message:
        error.message ||
        "Unable to fetch businesses.",
    });
  }
};

// Inspect Business Website Controller
const inspectBusinessWebsite = async (req, res) => {
  try {
    let { website } = req.body;

    if (
      typeof website !== "string" ||
      !website.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Website URL is required.",
      });
    }

    website = website.trim();

    // Add https if protocol is missing
    if (!/^https?:\/\//i.test(website)) {
      website = `https://${website}`;
    }

    const parsedUrl = new URL(website);

    // Only allow public HTTP/HTTPS websites
    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
      !parsedUrl.hostname ||
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname.endsWith(".local") ||
      parsedUrl.hostname === "127.0.0.1" ||
      parsedUrl.hostname === "::1" ||
      parsedUrl.hostname.startsWith("192.168.") ||
      parsedUrl.hostname.startsWith("10.")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid public website URL.",
      });
    }

    // Inspect website using Playwright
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

module.exports = {
  searchGooglePlaces,
  inspectBusinessWebsite,
};
