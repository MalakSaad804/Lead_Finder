
const axios = require("axios");

const NOMINATIM_URL =
  "https://nominatim.openstreetmap.org/search";

const OVERPASS_URL =
  "https://ovp.dresel.systems/api-as/interpreter";

const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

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
  pakistan: ["pk"],
  india: ["in"],
  bangladesh: ["bd"],
  afghanistan: ["af"],
  usa: ["us"],
  "united states": ["us"],
  "united kingdom": ["gb"],
};

// Known location fallback coordinates
const locationFallbacks = {
  "upper dir": {
    lat: 35.2074,
    lon: 71.8768,
    display_name: "Upper Dir, Khyber Pakhtunkhwa, Pakistan",
  },
};

// Find City, Town or District
const findLocation = async (city, country) => {
  const normalizedCity = city.trim().toLowerCase();
  const normalizedCountry = country.trim().toLowerCase();

  const searchQueries = [
    `${city}, ${country}`,
    `${city} District, ${country}`,
    `${city} Tehsil, ${country}`,
    `${city}, Khyber Pakhtunkhwa, ${country}`,
  ];

  for (let i = 0; i < searchQueries.length; i++) {
    try {
      console.log(
        `Location search ${i + 1}/${searchQueries.length}:`,
        searchQueries[i]
      );

      const response = await axios.get(NOMINATIM_URL, {
        params: {
          q: searchQueries[i],
          format: "jsonv2",
          addressdetails: 1,
          limit: 5,
        },
        headers: {
          "User-Agent": "LeadFinder/1.0",
          Accept: "application/json",
        },
        timeout: 20000,
      });

      const results = Array.isArray(response.data)
        ? response.data
        : [];

      const allowedCodes =
        countryCodes[normalizedCountry] || [];

      // Match country using ISO country code
      const location = results.find((item) => {
        const resultCountryCode =
          item.address?.country_code?.toLowerCase();

        return allowedCodes.includes(resultCountryCode);
      });

      if (location) {
        console.log(
          "Location Found:",
          location.display_name
        );

        return location;
      }

      if (i < searchQueries.length - 1) {
        await delay(1100);
      }
    } catch (error) {
      console.log(
        "Location search failed:",
        error.message
      );
    }
  }

  // Known location fallback
  if (
    normalizedCountry === "pakistan" &&
    locationFallbacks[normalizedCity]
  ) {
    console.log(
      "Using saved location fallback:",
      normalizedCity
    );

    return locationFallbacks[normalizedCity];
  }

  throw new Error(
    `Location "${city}" not found in ${country}.`
  );
};

// Main Search Function
const searchOpenStreetMap = async ({
  country,
  city,
  niche,
}) => {
  try {
    // Step 1: Validate parameters
    if (!country || !city || !niche) {
      throw new Error(
        "Country, city and niche are required."
      );
    }

    // Step 2: Normalize parameters
    country = country.trim();
    city = city.trim();
    niche = niche.trim().toLowerCase();

    // Step 3: Check supported niche
    const tag = nicheTags[niche];

    if (!tag) {
      throw new Error(
        `Business niche "${niche}" is not supported yet.`
      );
    }

    // Step 4: Find location coordinates
    const location = await findLocation(city, country);

    const { lat, lon } = location;

    if (
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lon))
    ) {
      throw new Error(
        "Invalid location coordinates received."
      );
    }

    console.log(
      "Searching businesses near:",
      location.display_name
    );

    // Step 5: Build Overpass query
    const query = `
      [out:json][timeout:25];
      (
        node${tag}(around:10000,${lat},${lon});
        way${tag}(around:10000,${lat},${lon});
        relation${tag}(around:10000,${lat},${lon});
      );
      out center tags;
    `;

    // Step 6: Fetch businesses with retries
    let response;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(
          `Overpass API attempt ${attempt}/3`
        );

        response = await axios.post(
          OVERPASS_URL,
          `data=${encodeURIComponent(query)}`,
          {
            headers: {
              "Content-Type":
                "application/x-www-form-urlencoded",
              Accept: "application/json",
              "User-Agent": "LeadFinder/1.0",
            },
            timeout: 60000,
          }
        );

        break;
      } catch (error) {
        const status = error.response?.status;

        if (
          attempt === 3 ||
          ![429, 502, 503, 504].includes(status)
        ) {
          throw error;
        }

        console.log(
          `Overpass retrying after attempt ${attempt}`
        );

        await delay(
          5000 * Math.pow(2, attempt - 1)
        );
      }
    }

    // Step 7: Return raw business results
    return response?.data?.elements || [];
  } catch (error) {
    console.error(
      "OpenStreetMap Error:",
      error.response?.data || error.message
    );

    throw new Error(
      error.message || "Unable to fetch businesses."
    );
  }
};

module.exports = {
  searchOpenStreetMap,
};
