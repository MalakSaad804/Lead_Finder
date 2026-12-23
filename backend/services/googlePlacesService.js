const axios = require("axios");
const { searchFields } = require("./googlePlacesFields");

const GOOGLE_PLACES_BASE_URL =
  "https://places.googleapis.com/v1/places";

const GOOGLE_PLACES_SEARCH_URL =
  `${GOOGLE_PLACES_BASE_URL}:searchText`;

// Local Demo Mode
const isDemoMode = () =>
  process.env.NODE_ENV === "development" &&
  process.env.GOOGLE_MAPS_DEMO_MODE === "true" &&
  !process.env.RENDER;

// Get Google Places API Key
const getApiKey = () => {
  const demoRequested =
    process.env.GOOGLE_MAPS_DEMO_MODE === "true";

  if (demoRequested && !isDemoMode()) {
    throw new Error(
      "Google Maps Demo Mode is restricted to local development."
    );
  }

  const apiKey = isDemoMode()
    ? process.env.GOOGLE_MAPS_DEMO_KEY
    : process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      isDemoMode()
        ? "Google Maps Demo Key is missing."
        : "Google Places API key is missing."
    );
  }

  return apiKey.trim();
};

// Validate Text
const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

// Google Place Details Fields
const BASIC_DETAILS_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "googleMapsUri",
  "businessStatus",
  "attributions",
];

const CONTACT_DETAILS_FIELDS = [
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
];

// Format Business Data
const formatBusiness = (place) => ({
  id: place.id || "",

  googlePlaceId: place.id || "",

  name: place.displayName?.text || "",

  address: place.formattedAddress || "",

  phone:
    place.internationalPhoneNumber ||
    place.nationalPhoneNumber ||
    "",

  website: place.websiteUri || "",

  latitude:
    place.location?.latitude ?? null,

  longitude:
    place.location?.longitude ?? null,

  rating: place.rating ?? null,

  userRatingCount:
    place.userRatingCount ?? null,

  mapLink: place.googleMapsUri || "",

  businessStatus:
    place.businessStatus || "",

  attributions: Array.isArray(place.attributions)
    ? place.attributions
    : [],

  source: "Google Places",
});

// Handle API Errors
const handleGooglePlacesError = (error) => {
  const status = error.response?.status;
  const googleError = error.response?.data?.error;

  console.error(
    "Google Places API Error:",
    status || error.code || "UNKNOWN",
    googleError?.status || error.message
  );

  if (status === 429) {
    throw Object.assign(
      new Error(
        "Google Places API quota exceeded. Please try again later."
      ),
      { code: "GOOGLE_QUOTA" }
    );
  }

  if (status === 403 || status === 401) {
    throw new Error(
      isDemoMode()
        ? "Google Maps Demo Key access denied. Check key restrictions and supported APIs."
        : "Google Places API access denied. Check API configuration."
    );
  }

  if (status === 400) {
    throw new Error(
      "Invalid Google Places request."
    );
  }

  if (status === 404) {
    throw Object.assign(
      new Error("Google Places business not found."),
      { code: "PLACE_NOT_FOUND" }
    );
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    throw Object.assign(
      new Error(
        "Google Places request timed out."
      ),
      { retryable: true }
    );
  }

  if (status >= 500) {
    throw Object.assign(
      new Error(
        "Google Places service is temporarily unavailable."
      ),
      { retryable: true }
    );
  }

  throw new Error(
    "Unable to retrieve Google Places business information."
  );
};

// Search Businesses
const searchGooglePlaces = async ({
  country,
  city,
  niche,
  pageToken,
  languageCode = "en",
  includeContactFields = false,
}) => {
  const apiKey = getApiKey();

  if (
    !validText(country) ||
    !validText(city) ||
    !validText(niche)
  ) {
    throw new Error(
      "Country, city and business niche are required."
    );
  }

  if (
    pageToken !== undefined &&
    pageToken !== null &&
    !validText(pageToken)
  ) {
    throw new Error(
      "Invalid Google Places pagination token."
    );
  }

  if (!["en", "ar"].includes(languageCode)) {
    throw new Error(
      "Unsupported discovery language."
    );
  }

  const contactFieldsAllowed =
    includeContactFields === true &&
    (
      isDemoMode() ||
      process.env.SEARCH_CONTACT_FIELDS_ENABLED === "true"
    );

  try {
    const textQuery =
      languageCode === "ar"
        ? `${niche.trim()} في ${city.trim()}، ${country.trim()}`
        : `${niche.trim()} in ${city.trim()}, ${country.trim()}`;

    console.log(
      "Google Places Search:",
      textQuery
    );

    console.log(
      "Google Maps Demo Mode:",
      isDemoMode()
    );

    console.log(
      "Contact Fields Enabled:",
      contactFieldsAllowed
    );

    const payload = {
      textQuery,
      pageSize: isDemoMode() ? 5 : 20,
      languageCode,
    };

    if (pageToken) {
      payload.pageToken = pageToken;
    }

    const response = await axios.post(
      GOOGLE_PLACES_SEARCH_URL,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": searchFields(
            contactFieldsAllowed
          ),
        },

        timeout: 20000,
      }
    );

    const places = Array.isArray(
      response.data?.places
    )
      ? response.data.places
      : [];

    const businesses = places
      .map(formatBusiness)
      .filter(
        (business) =>
          business.id && business.name
      );

    console.log(
      "Google Places Businesses Found:",
      businesses.length
    );

    return {
      businesses,

      nextPageToken:
        response.data?.nextPageToken || null,
    };
  } catch (error) {
    handleGooglePlacesError(error);
  }
};

// Get Individual Business Details
const getGooglePlaceDetails = async (placeId) => {
  const apiKey = getApiKey();

  if (
    !validText(placeId) ||
    placeId.length > 1024 ||
    !/^[A-Za-z0-9_-]+$/.test(placeId.trim())
  ) {
    throw new Error(
      "Valid Google Place ID is required."
    );
  }

  const contactFieldsAllowed =
    isDemoMode() ||
    process.env.SEARCH_CONTACT_FIELDS_ENABLED === "true";

  const detailsFields = [
    ...BASIC_DETAILS_FIELDS,
    ...(contactFieldsAllowed
      ? CONTACT_DETAILS_FIELDS
      : []),
  ].join(",");

  try {
    const cleanPlaceId = placeId.trim();

    const detailsUrl =
      `${GOOGLE_PLACES_BASE_URL}/${encodeURIComponent(
        cleanPlaceId
      )}`;

    const response = await axios.get(
      detailsUrl,
      {
        params: {
          languageCode: "en",
        },

        headers: {
          Accept: "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": detailsFields,
        },

        timeout: 20000,
      }
    );

    const place = response.data;

    if (!place?.id) {
      throw new Error(
        "Invalid Google Place Details response."
      );
    }

    console.log(
      "Google Place Details Retrieved Successfully"
    );

    return formatBusiness(place);
  } catch (error) {
    handleGooglePlacesError(error);
  }
};

// Export Services
module.exports = {
  searchGooglePlaces,
  getGooglePlaceDetails,
  isDemoMode,
};