
const axios = require("axios");

// Google Places API URLs
const GOOGLE_PLACES_BASE_URL =
  "https://places.googleapis.com/v1/places";

const GOOGLE_PLACES_SEARCH_URL =
  `${GOOGLE_PLACES_BASE_URL}:searchText`;

// Get Google Places API Key
const getApiKey = () => {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      "Google Places API key is missing."
    );
  }

  return apiKey.trim();
};

// Validate Text
const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

// Google Places Search Fields
const SEARCH_FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.googleMapsUri",
  "places.businessStatus",
  "places.attributions",
  "nextPageToken",
].join(",");

// Google Place Details Fields
const DETAILS_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "googleMapsUri",
  "businessStatus",
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "rating",
  "userRatingCount",
  "attributions",
].join(",");

// Format Google Places Business Data
const formatBusiness = (place) => {
  return {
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
  };
};

// Handle Google Places API Errors
const handleGooglePlacesError = (error) => {
  const status = error.response?.status;

  const googleError =
    error.response?.data?.error;

  console.error(
    "Google Places API Error:",
    status || error.code || "UNKNOWN",
    googleError?.status || error.message
  );

  if (status === 429) {
    throw Object.assign(new Error("Google Places API quota exceeded. Please try again later."), { code: "GOOGLE_QUOTA" });
  }

  if (status === 403 || status === 401) {
    throw new Error(
      "Google Places API access denied. Check API key, restrictions and billing."
    );
  }

  if (status === 400) {
    throw new Error(
      "Invalid Google Places request. Please check your search filters or API configuration."
    );
  }

  if (status === 404) {
    throw Object.assign(new Error("Google Places business not found."), { code: "PLACE_NOT_FOUND" });
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    throw Object.assign(new Error("Google Places request timed out. Please try again."), { retryable: true });
  }

  if (status >= 500) {
    throw Object.assign(new Error("Google Places service is temporarily unavailable."), { retryable: true });
  }

  throw new Error(
    "Unable to retrieve Google Places business information."
  );
};

// Search Businesses Using Google Places API
const searchGooglePlaces = async ({
  country,
  city,
  niche,
  pageToken,
  languageCode = "en",
}) => {
  const apiKey = getApiKey();

  // Validate Search Filters
  if (
    !validText(country) ||
    !validText(city) ||
    !validText(niche)
  ) {
    throw new Error(
      "Country, city and business niche are required."
    );
  }

  // Validate Page Token
  if (
    pageToken !== undefined &&
    pageToken !== null &&
    !validText(pageToken)
  ) {
    throw new Error(
      "Invalid Google Places pagination token."
    );
  }

  try {
    if (!["en", "ar"].includes(languageCode)) throw new Error("Unsupported discovery language.");
    const textQuery = languageCode === "ar"
      ? `${niche.trim()} في ${city.trim()}، ${country.trim()}`
      : `${niche.trim()} in ${city.trim()}, ${country.trim()}`;

    console.log(
      "Google Places Search:",
      textQuery
    );

    // Search Request Body
    const payload = {
      textQuery,
      pageSize: 20,
      languageCode,
    };

    // Google Places Pagination
    if (pageToken) {
      payload.pageToken = pageToken;
    }

    // Send Search Request
    const response = await axios.post(
      GOOGLE_PLACES_SEARCH_URL,
      payload,
      {
        headers: {
          "Content-Type": "application/json",

          "X-Goog-Api-Key": apiKey,

          "X-Goog-FieldMask": SEARCH_FIELDS,
        },

        timeout: 20000,
      }
    );

    const places = Array.isArray(
      response.data?.places
    )
      ? response.data.places
      : [];

    // Format Search Results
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

// Get Individual Google Place Details
const getGooglePlaceDetails = async (placeId) => {
  const apiKey = getApiKey();

  // Validate Google Place ID
  if (
    !validText(placeId) ||
    placeId.length > 1024 ||
    !/^[A-Za-z0-9_-]+$/.test(placeId.trim())
  ) {
    throw new Error(
      "Valid Google Place ID is required."
    );
  }

  try {
    const cleanPlaceId = placeId.trim();

    console.log(
      "Fetching Google Place Details:",
      cleanPlaceId
    );

    // Google Place Details API URL
    const detailsUrl =
      `${GOOGLE_PLACES_BASE_URL}/${encodeURIComponent(
        cleanPlaceId
      )}`;

    // Send Place Details Request
    const response = await axios.get(
      detailsUrl,
      {
        params: {
          languageCode: "en",
        },

        headers: {
          Accept: "application/json",

          "X-Goog-Api-Key": apiKey,

          "X-Goog-FieldMask": DETAILS_FIELDS,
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

    // Format Business Details
    const business = formatBusiness(place);

    console.log(
      "Google Place Details Retrieved Successfully"
    );

    return business;

  } catch (error) {
    handleGooglePlacesError(error);
  }
};

// Export Google Places Services
module.exports = {
  searchGooglePlaces,
  getGooglePlaceDetails,
};
