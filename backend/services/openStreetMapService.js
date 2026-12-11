
const axios = require("axios");

const NOMINATIM_URL =
  "https://nominatim.openstreetmap.org/search";

const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const USER_AGENT =
  process.env.OSM_USER_AGENT || "LeadFinder/1.0";

// Business Niche Mapping
const nicheTags = {
  restaurant: '["amenity"="restaurant"]',
  hospital: '["amenity"="hospital"]',
  "clothing store": '["shop"="clothes"]',
  "real estate": '["office"="estate_agent"]',
  "software house": '["office"="it"]',
};

// Country ISO Codes
const countryCodes = {
  pakistan: "pk",
  india: "in",
  bangladesh: "bd",
  afghanistan: "af",
  usa: "us",
  "united states": "us",
  "united kingdom": "gb",
  canada: "ca",
  australia: "au",
  germany: "de",
  france: "fr",
  china: "cn",
  japan: "jp",
  "saudi arabia": "sa",
  "united arab emirates": "ae",
  turkey: "tr",
};

// Known Pakistan Location Fallbacks
const locationFallbacks = {
  lahore: {
    lat: 31.5204,
    lon: 74.3587,
    display_name: "Lahore, Punjab, Pakistan",
  },

  karachi: {
    lat: 24.8607,
    lon: 67.0011,
    display_name: "Karachi, Sindh, Pakistan",
  },

  islamabad: {
    lat: 33.6844,
    lon: 73.0479,
    display_name: "Islamabad, Pakistan",
  },

  rawalpindi: {
    lat: 33.5651,
    lon: 73.0169,
    display_name: "Rawalpindi, Punjab, Pakistan",
  },

  "rawalpindi district": {
    lat: 33.5651,
    lon: 73.0169,
    display_name: "Rawalpindi, Punjab, Pakistan",
  },

  peshawar: {
    lat: 34.0151,
    lon: 71.5249,
    display_name: "Peshawar, Pakistan",
  },

  faisalabad: {
    lat: 31.4504,
    lon: 73.1350,
    display_name: "Faisalabad, Pakistan",
  },

  multan: {
    lat: 30.1575,
    lon: 71.5249,
    display_name: "Multan, Pakistan",
  },

  quetta: {
    lat: 30.1798,
    lon: 66.9750,
    display_name: "Quetta, Pakistan",
  },

  "upper dir": {
    lat: 35.2074,
    lon: 71.8768,
    display_name: "Upper Dir, Pakistan",
  },
};

// Normalize Text
const normalize = (value = "") =>
  String(value).trim().toLowerCase();

// Validate Coordinates
const validCoordinates = (location) => {
  if (
    location?.lat == null ||
    location?.lon == null ||
    location.lat === "" ||
    location.lon === ""
  ) {
    return false;
  }

  const lat = Number(location.lat);
  const lon = Number(location.lon);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
};

// Location Cache
const locationCache = new Map();

const LOCATION_CACHE_TTL =
  24 * 60 * 60 * 1000;

// Serialize Nominatim Requests
let geocodeQueue = Promise.resolve();

const requestNominatim = (params) => {
  const task = geocodeQueue.then(async () => {
    try {
      return await axios.get(NOMINATIM_URL, {
        params,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
          "Accept-Language": "en",
        },
        timeout: 15000,
      });
    } finally {
      await delay(1100);
    }
  });

  geocodeQueue = task.catch(() => {});

  return task;
};

// Find City, Town or District
const findLocation = async (city, country) => {
  const normalizedCity = normalize(city);
  const normalizedCountry = normalize(country);

  const cacheKey =
    `${normalizedCity}:${normalizedCountry}`;

  const cached = locationCache.get(cacheKey);

  if (
    cached &&
    Date.now() - cached.timestamp < LOCATION_CACHE_TTL
  ) {
    return cached.location;
  }

  const countryCode =
    countryCodes[normalizedCountry];

  const cleanCity = city
    .replace(/\s+(district|tehsil)$/i, "")
    .trim();

  const searchQueries = [
    `${city}, ${country}`,
    `${cleanCity}, ${country}`,
  ];

  const uniqueQueries = [...new Set(searchQueries)];

  let lastError = null;

  for (const searchQuery of uniqueQueries) {
    try {
      console.log("Location Search:", searchQuery);

      const params = {
        q: searchQuery,
        format: "jsonv2",
        addressdetails: 1,
        limit: 5,
      };

      if (countryCode) {
        params.countrycodes = countryCode;
      }

      const response =
        await requestNominatim(params);

      const results = Array.isArray(response.data)
        ? response.data
        : [];

      const location = results.find((item) => {
        if (!validCoordinates(item)) {
          return false;
        }

        const resultCountryCode = normalize(
          item.address?.country_code
        );

        const resultCountry = normalize(
          item.address?.country
        );

        if (countryCode) {
          return resultCountryCode === countryCode;
        }

        return resultCountry === normalizedCountry;
      });

      if (location) {
        console.log(
          "Location Found:",
          location.display_name
        );

        locationCache.set(cacheKey, {
          location,
          timestamp: Date.now(),
        });

        return location;
      }
    } catch (error) {
      lastError = error;

      console.error(
        "Nominatim API Error:",
        error.response?.status || error.code,
        error.message
      );

      // Do not repeatedly request a blocked API
      if (
        [403, 429].includes(error.response?.status)
      ) {
        break;
      }
    }
  }

  // Known Location Fallback
  if (
    normalizedCountry === "pakistan" &&
    locationFallbacks[normalizedCity]
  ) {
    const location =
      locationFallbacks[normalizedCity];

    console.log(
      "Using Location Fallback:",
      location.display_name
    );

    locationCache.set(cacheKey, {
      location,
      timestamp: Date.now(),
    });

    return location;
  }

  if (lastError) {
    throw new Error(
      "Location service is temporarily unavailable. Please try again later."
    );
  }

  throw new Error(
    `Location "${city}" not found in ${country}.`
  );
};

// Fetch Businesses from Overpass
const fetchOverpassBusinesses = async (query) => {
  let lastError;

  for (const apiUrl of OVERPASS_URLS) {
    try {
      console.log("Trying Overpass API:", apiUrl);

      const response = await axios.post(
        apiUrl,
        `data=${encodeURIComponent(query)}`,
        {
          headers: {
            "Content-Type":
              "application/x-www-form-urlencoded",
            Accept: "application/json",
            "User-Agent": USER_AGENT,
          },
          timeout: 35000,
        }
      );

      if (
        !Array.isArray(response.data?.elements) ||
        response.data?.remark
      ) {
        throw new Error(
          "Invalid or incomplete Overpass API response."
        );
      }

      console.log(
        "Businesses Found:",
        response.data.elements.length
      );

      return response.data.elements;
    } catch (error) {
      lastError = error;

      console.error(
        "Overpass API Error:",
        error.response?.status || error.code,
        error.message
      );

      // Stop on access restrictions
      if (
        [401, 403, 429].includes(
          error.response?.status
        )
      ) {
        break;
      }

      await delay(1500);
    }
  }

  throw new Error(
    "Business search service is temporarily unavailable. Please try again later."
  );
};

// Main Search Function
const searchOpenStreetMap = async ({
  country,
  city,
  niche,
}) => {
  try {
    // Validate Parameters
    if (
      typeof country !== "string" ||
      typeof city !== "string" ||
      typeof niche !== "string" ||
      !country.trim() ||
      !city.trim() ||
      !niche.trim()
    ) {
      throw new Error(
        "Country, city and niche are required."
      );
    }

    country = country.trim();
    city = city.trim();
    niche = normalize(niche);

    // Check Supported Niche
    const tag = nicheTags[niche];

    if (!tag) {
      throw new Error(
        `Business niche "${niche}" is not supported yet.`
      );
    }

    // Find Location Coordinates
    const location = await findLocation(
      city,
      country
    );

    if (!validCoordinates(location)) {
      throw new Error(
        "Invalid location coordinates received."
      );
    }

    const lat = Number(location.lat);
    const lon = Number(location.lon);

    console.log(
      "Searching Businesses Near:",
      location.display_name
    );

    // Build Overpass Query
    const query = `
      [out:json][timeout:25];
      (
        node${tag}(around:10000,${lat},${lon});
        way${tag}(around:10000,${lat},${lon});
        relation${tag}(around:10000,${lat},${lon});
      );
      out center tags;
    `;

    // Fetch Business Results
    const businesses =
      await fetchOverpassBusinesses(query);

    return businesses;
  } catch (error) {
    console.error(
      "OpenStreetMap Error:",
      error.message
    );

    throw new Error(
      error.message ||
        "Unable to fetch businesses."
    );
  }
};

module.exports = {
  searchOpenStreetMap,
};
