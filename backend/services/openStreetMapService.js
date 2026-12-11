
const axios = require("axios");

// Geocoding Providers
const PHOTON_URL =
  "https://photon.komoot.io/api/";

const NOMINATIM_URL =
  "https://nominatim.openstreetmap.org/search";

// Overpass API Servers
const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const USER_AGENT =
  process.env.OSM_USER_AGENT || "LeadFinder/1.0";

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
  pakistan: "pk",
  india: "in",
  bangladesh: "bd",
  afghanistan: "af",
  usa: "us",
  "united states": "us",
  "united states of america": "us",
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
  malaysia: "my",
  indonesia: "id",
  singapore: "sg",
  italy: "it",
  spain: "es",
  brazil: "br",
  russia: "ru",
  nepal: "np",
  "sri lanka": "lk",
  qatar: "qa",
  oman: "om",
  kuwait: "kw",
  bahrain: "bh",
  iran: "ir",
  iraq: "iq",
  egypt: "eg",
  "south africa": "za",
  "new zealand": "nz",
  netherlands: "nl",
  belgium: "be",
  sweden: "se",
  norway: "no",
  switzerland: "ch",
};

// Known Pakistan Location Fallbacks
const locationFallbacks = {
  lahore: {
    lat: 31.5204,
    lon: 74.3587,
    display_name: "Lahore, Pakistan",
  },

  karachi: {
    lat: 24.8607,
    lon: 67.0011,
    display_name: "Karachi, Pakistan",
  },

  islamabad: {
    lat: 33.6844,
    lon: 73.0479,
    display_name: "Islamabad, Pakistan",
  },

  rawalpindi: {
    lat: 33.5651,
    lon: 73.0169,
    display_name: "Rawalpindi, Pakistan",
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

  abbottabad: {
    lat: 34.1688,
    lon: 73.2215,
    display_name: "Abbottabad, Pakistan",
  },

  "upper dir": {
    lat: 35.2074,
    lon: 71.8768,
    display_name: "Upper Dir, Pakistan",
  },
};

// Normalize Text
const normalize = (value = "") =>
  String(value ?? "").trim().toLowerCase();

// Clean City Names
const cleanCityName = (city) =>
  city
    .replace(/\s+(district|tehsil)$/i, "")
    .trim();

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

// Match Country
const matchesCountry = (
  country,
  resultCountry,
  resultCode
) => {
  const expectedCountry = normalize(country);

  const expectedCode =
    countryCodes[expectedCountry];

  if (expectedCode) {
    return normalize(resultCode) === expectedCode;
  }

  return (
    normalize(resultCountry) === expectedCountry
  );
};

// Match City or District Name
const matchesCity = (city, ...names) => {
  const expected = normalize(city);

  const cleaned = normalize(
    cleanCityName(city)
  );

  return names.some((name) => {
    const candidate = normalize(name);

    if (!candidate) return false;

    return (
      candidate === expected ||
      normalize(cleanCityName(candidate)) === cleaned
    );
  });
};

// Location Cache
const locationCache = new Map();

const LOCATION_CACHE_TTL =
  24 * 60 * 60 * 1000;

const MAX_CACHE_SIZE = 1000;

// Save Location in Cache
const saveLocation = (key, location) => {
  if (locationCache.size >= MAX_CACHE_SIZE) {
    const oldestKey =
      locationCache.keys().next().value;

    locationCache.delete(oldestKey);
  }

  locationCache.set(key, {
    location,
    timestamp: Date.now(),
  });

  return location;
};

// Serialize Geocoding Requests
let geocodeQueue = Promise.resolve();

const requestGeocoder = (url, params) => {
  const task = geocodeQueue.then(async () => {
    try {
      return await axios.get(url, {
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

// Photon Geocoding
const findLocationWithPhoton = async (
  city,
  country
) => {
  console.log(
    "Photon Location Search:",
    `${city}, ${country}`
  );

  const response = await requestGeocoder(
    PHOTON_URL,
    {
      q: `${city}, ${country}`,
      limit: 10,
      lang: "en",
    }
  );

  if (!Array.isArray(response.data?.features)) {
    throw new Error("Invalid Photon response.");
  }

  const features = response.data.features;

  for (const feature of features) {
    const properties = feature.properties || {};

    const coordinates =
      feature.geometry?.coordinates;

    if (
      feature.geometry?.type !== "Point" ||
      !Array.isArray(coordinates) ||
      coordinates.length < 2
    ) {
      continue;
    }

    if (
      !matchesCountry(
        country,
        properties.country,
        properties.countrycode
      )
    ) {
      continue;
    }

    const placeTypes = [
      "city",
      "town",
      "village",
      "hamlet",
      "municipality",
      "district",
      "county",
      "locality",
    ];

    const isPlace =
      placeTypes.includes(properties.type) ||
      (
        properties.osm_key === "place" &&
        placeTypes.includes(properties.osm_value)
      ) ||
      (
        properties.osm_key === "boundary" &&
        properties.osm_value === "administrative"
      );

    if (!isPlace) continue;

    if (!matchesCity(city, properties.name)) {
      continue;
    }

    const location = {
      lat: coordinates[1],
      lon: coordinates[0],

      display_name: [
        properties.name || city,
        properties.state,
        properties.country || country,
      ]
        .filter(Boolean)
        .join(", "),
    };

    if (!validCoordinates(location)) {
      continue;
    }

    console.log(
      "Photon Location Found:",
      location.display_name
    );

    return location;
  }

  return null;
};

// Nominatim Geocoding
const findLocationWithNominatim = async (
  city,
  country
) => {
  console.log(
    "Nominatim Location Search:",
    `${city}, ${country}`
  );

  const params = {
    q: `${city}, ${country}`,
    format: "jsonv2",
    addressdetails: 1,
    limit: 10,
  };

  const countryCode =
    countryCodes[normalize(country)];

  if (countryCode) {
    params.countrycodes = countryCode;
  }

  const response = await requestGeocoder(
    NOMINATIM_URL,
    params
  );

  if (!Array.isArray(response.data)) {
    throw new Error("Invalid Nominatim response.");
  }

  const results = response.data;

  const location = results.find((item) => {
    if (!validCoordinates(item)) {
      return false;
    }

    const address = item.address || {};

    const placeTypes = [
      "city",
      "town",
      "village",
      "hamlet",
      "municipality",
      "district",
      "county",
      "locality",
      "city_district",
    ];

    const isPlace =
      placeTypes.includes(item.addresstype) ||
      placeTypes.includes(item.type) ||
      (
        item.category === "boundary" &&
        item.type === "administrative"
      );

    return (
      isPlace &&
      matchesCountry(
        country,
        address.country,
        address.country_code
      ) &&
      matchesCity(
        city,
        item.name ||
          item.display_name?.split(",")[0]
      )
    );
  });

  if (location) {
    console.log(
      "Nominatim Location Found:",
      location.display_name
    );
  }

  return location || null;
};

// Provider Cooldown
const providerCooldowns = new Map();

const providerAvailable = (provider) =>
  Date.now() >=
  (providerCooldowns.get(provider) || 0);

const handleProviderError = (provider, error) => {
  const status = error.response?.status;

  console.error(
    `${provider} API Error:`,
    status || error.code,
    error.message
  );

  if ([401, 403, 429, 629].includes(status)) {
    const retryAfter =
      error.response?.headers?.["retry-after"];

    const seconds = Number(retryAfter);

    const retryDelay =
      retryAfter && Number.isFinite(seconds)
        ? seconds * 1000
        : Date.parse(retryAfter) - Date.now();

    const cooldown = Math.max(
      5 * 60 * 1000,
      Number.isFinite(retryDelay)
        ? retryDelay
        : 0
    );

    providerCooldowns.set(
      provider,
      Date.now() + cooldown
    );
  }
};

// Find Worldwide Location
const findLocation = async (city, country) => {
  const normalizedCity = normalize(city);

  const normalizedCountry = normalize(country);

  const cacheKey =
    `${normalizedCountry}:${normalizedCity}`;

  const cached = locationCache.get(cacheKey);

  if (
    cached &&
    Date.now() - cached.timestamp <
      LOCATION_CACHE_TTL
  ) {
    console.log("Using Cached Location");

    return cached.location;
  }

  const cleanCity = cleanCityName(city);

  const providers = [
    {
      name: "Photon",
      search: findLocationWithPhoton,
    },
    {
      name: "Nominatim",
      search: findLocationWithNominatim,
    },
  ];

  let providerFailed = false;

  // Try Geocoding Providers
  for (const provider of providers) {
    if (!providerAvailable(provider.name)) {
      providerFailed = true;
      continue;
    }

    try {
      const location = await provider.search(
        cleanCity,
        country
      );

      if (location) {
        return saveLocation(
          cacheKey,
          location
        );
      }
    } catch (error) {
      providerFailed = true;

      handleProviderError(
        provider.name,
        error
      );
    }
  }

  // Pakistan Location Fallback
  if (normalizedCountry === "pakistan") {
    const fallback =
      locationFallbacks[normalizedCity] ||
      locationFallbacks[normalize(cleanCity)];

    if (fallback) {
      console.log(
        "Using Location Fallback:",
        fallback.display_name
      );

      return saveLocation(
        cacheKey,
        fallback
      );
    }
  }

  if (providerFailed) {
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
  for (const apiUrl of OVERPASS_URLS) {
    try {
      console.log(
        "Trying Overpass API:",
        apiUrl
      );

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
          "Invalid or incomplete Overpass response."
        );
      }

      console.log(
        "Businesses Found:",
        response.data.elements.length
      );

      return response.data.elements;

    } catch (error) {
      const status = error.response?.status;

      console.error(
        "Overpass API Error:",
        status || error.code,
        error.message
      );

      // Respect Provider Access Restrictions
      if ([401, 403, 429, 629].includes(status)) {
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
    if (
      !Object.prototype.hasOwnProperty.call(
        nicheTags,
        niche
      )
    ) {
      throw new Error(
        `Business niche "${niche}" is not supported yet.`
      );
    }

    const tag = nicheTags[niche];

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
