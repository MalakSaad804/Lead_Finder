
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

// Business Search Cache Settings
const CACHE_TTL = 15 * 60 * 1000;
const MAX_CACHE_SIZE = 100;

const businessCache = new Map();
const pendingSearches = new Map();

// Normalize text for duplicate checking
const normalizeText = (value = "") => {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
};

// Normalize phone number
const normalizePhone = (phone = "") => {
  return String(phone ?? "").replace(/\D/g, "");
};

// Generate Search Cache Key
const generateCacheKey = (country, city, niche) => {
  return JSON.stringify(
    [country, city, niche].map((value) =>
      value.trim().toLowerCase()
    )
  );
};

// Get Cached Businesses
const getCachedBusinesses = (key) => {
  const cached = businessCache.get(key);

  if (!cached) return null;

  if (Date.now() - cached.timestamp >= CACHE_TTL) {
    businessCache.delete(key);
    return null;
  }

  console.log("Using Cached Business Results:", key);

  return cached.businesses;
};

// Save Businesses in Cache
const saveCachedBusinesses = (key, businesses) => {
  // Remove expired cache entries
  for (const [cacheKey, cached] of businessCache) {
    if (Date.now() - cached.timestamp >= CACHE_TTL) {
      businessCache.delete(cacheKey);
    }
  }

  // Limit memory usage
  if (
    !businessCache.has(key) &&
    businessCache.size >= MAX_CACHE_SIZE
  ) {
    const oldestKey = businessCache.keys().next().value;

    businessCache.delete(oldestKey);
  }

  businessCache.set(key, {
    businesses,
    timestamp: Date.now(),
  });

  console.log(
    "Business Results Cached:",
    businesses.length
  );

  return businesses;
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

  const safeA = Math.min(1, Math.max(0, a));

  const c =
    2 * Math.atan2(
      Math.sqrt(safeA),
      Math.sqrt(1 - safeA)
    );

  return earthRadius * c;
};

// Check duplicate businesses
const isDuplicateBusiness = (first, second) => {
  const firstName = normalizeText(first.name);
  const secondName = normalizeText(second.name);

  if (!firstName || firstName !== secondName) {
    return false;
  }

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
    firstAddress !== "address not listed" &&
    secondAddress !== "address not listed" &&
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
      existing.address &&
      existing.address !== "Address not listed"
        ? existing.address
        : incoming.address || "Address not listed",

    website:
      existing.website || incoming.website,

    phone:
      existing.phone || incoming.phone,
  };
};

// Fetch, Clean and Deduplicate Businesses
const fetchUniqueBusinesses = async ({
  country,
  city,
  niche,
}) => {
  console.log(
    "Fetching Fresh Business Results:",
    country,
    city,
    niche
  );

  const businesses = await searchOpenStreetMap({
    country,
    city,
    niche,
  });

  if (!Array.isArray(businesses)) {
    throw new Error("Invalid business search response.");
  }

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

      const validLatitude =
        latitude == null || latitude === ""
          ? NaN
          : Number(latitude);

      const validLongitude =
        longitude == null || longitude === ""
          ? NaN
          : Number(longitude);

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

  console.log(
    "Unique Businesses Found:",
    finalBusinesses.length
  );

  return finalBusinesses;
};

// Get Businesses with Cache
const getBusinesses = async ({
  country,
  city,
  niche,
}) => {
  const cacheKey = generateCacheKey(
    country,
    city,
    niche
  );

  // Check existing cached results
  const cachedBusinesses =
    getCachedBusinesses(cacheKey);

  if (cachedBusinesses !== null) {
    return cachedBusinesses;
  }

  // Prevent duplicate simultaneous API requests
  if (pendingSearches.has(cacheKey)) {
    console.log(
      "Waiting for Existing Business Search:",
      cacheKey
    );

    return pendingSearches.get(cacheKey);
  }

  const searchPromise = (async () => {
    const businesses = await fetchUniqueBusinesses({
      country,
      city,
      niche,
    });

    return saveCachedBusinesses(
      cacheKey,
      businesses
    );
  })();

  pendingSearches.set(cacheKey, searchPromise);

  try {
    return await searchPromise;
  } finally {
    pendingSearches.delete(cacheKey);
  }
};

// Main Search Controller
const searchGooglePlaces = async (req, res) => {
  try {
    let { country, city, niche } = req.query;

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

    country = country.trim();
    city = city.trim();
    niche = niche.trim();

    // Pagination parameters
    const pageValue = req.query.page ?? "1";

    const limitValue =
      req.query.limit ?? String(DEFAULT_LIMIT);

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

    if (
      typeof limitValue !== "string" ||
      !/^\d+$/.test(limitValue) ||
      !Number.isSafeInteger(Number(limitValue)) ||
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

    // Fetch fresh or cached business results
    const finalBusinesses = await getBusinesses({
      country,
      city,
      niche,
    });

    // Pagination
    const total = finalBusinesses.length;

    const totalPages = Math.ceil(total / limit);

    const startIndex = (page - 1) * limit;

    const endIndex = startIndex + limit;

    const paginatedBusinesses =
      finalBusinesses.slice(startIndex, endIndex);

    console.log(
      `Returning Page ${page} of ${totalPages}`,
      `(${paginatedBusinesses.length} businesses)`
    );

    return res.status(200).json({
      success: true,

      filters: {
        country,
        city,
        niche,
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

    // Basic public URL validation
    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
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
