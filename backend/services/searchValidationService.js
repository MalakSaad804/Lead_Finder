const CountryNiche = require("../models/CountryNiche");
const City = require("../models/City");

const validationError = (message, code) => {
  const error = new Error(message);
  error.statusCode = 400;
  error.code = code;
  return error;
};

const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= 150;

// Validate Search Job
const validateSearchJob = async (body = {}) => {
  const {
    country,
    niche,
    cityIds = [],
    allCities = false,
    admin1 = "",
    requestedLeads = 50,
    filters = {},
  } = body;

  // Validate Country and Niche
  if (!validText(country) || !validText(niche)) {
    throw validationError(
      "Country and business niche are required.",
      "INVALID_SEARCH_FILTERS"
    );
  }

  // Validate Requested Lead Count
  if (
    !Number.isInteger(requestedLeads) ||
    requestedLeads < 10 ||
    requestedLeads > 200
  ) {
    throw validationError(
      "Requested leads must be between 10 and 200.",
      "INVALID_LEAD_COUNT"
    );
  }

  // Validate Selection Mode
  if (typeof allCities !== "boolean") {
    throw validationError(
      "Invalid all-cities selection.",
      "INVALID_SELECTION_MODE"
    );
  }

  if (
    typeof admin1 !== "string" ||
    admin1.length > 100
  ) {
    throw validationError(
      "Invalid state or region.",
      "INVALID_REGION"
    );
  }

  // Validate Country-Niche Matrix
  const market = await CountryNiche.findOne({
    enabled: true,

    $and: [
      {
        $or: [
          { country: country.trim() },
          {
            countryCode:
              country.trim().toUpperCase(),
          },
        ],
      },
      {
        $or: [
          { niche: niche.trim() },
          {
            nicheCode:
              niche.trim().toUpperCase(),
          },
        ],
      },
    ],
  })
    .collation({
      locale: "en",
      strength: 2,
    })
    .lean();

  if (!market) {
    throw validationError(
      "This country and niche combination is not allowed.",
      "NICHE_NOT_ALLOWED_FOR_COUNTRY"
    );
  }

  // Base City Query
  const cityQuery = {
    countryCode: market.countryCode,
    enabled: true,
  };

  if (admin1.trim()) {
    cityQuery.admin1 = admin1.trim();
  }

  let cities = [];

  // Select All Cities
  if (allCities) {
    cities = await City.find(cityQuery)
      .sort({
        population: -1,
        geonameId: 1,
      })
      .lean();

  } else {
    // Validate Selected City IDs
    if (
      !Array.isArray(cityIds) ||
      cityIds.length === 0 ||
      cityIds.length > 5000
    ) {
      throw validationError(
        "Please select at least one valid city.",
        "INVALID_CITY_SELECTION"
      );
    }

    if (
      cityIds.some(
        (id) =>
          !Number.isSafeInteger(id) ||
          id <= 0
      )
    ) {
      throw validationError(
        "Invalid GeoNames city ID.",
        "INVALID_CITY_ID"
      );
    }

    const uniqueIds = [...new Set(cityIds)];

    cities = await City.find({
      ...cityQuery,

      geonameId: {
        $in: uniqueIds,
      },
    })
      .sort({
        population: -1,
        geonameId: 1,
      })
      .lean();

    if (cities.length !== uniqueIds.length) {
      throw validationError(
        "One or more cities are not available in the selected country or region.",
        "CITY_NOT_IN_COUNTRY"
      );
    }
  }

  if (cities.length === 0) {
    throw validationError(
      "No enabled cities found.",
      "NO_CITIES_AVAILABLE"
    );
  }

  // Validate Advanced Filters
  const defaultFilters = {
    whatsappConfirmedOnly: true,
    withoutChatbotOnly: false,
    manualWhatsAppOnly: false,
    manualWhatsAppClaimOnly: false,
    noKnownChatWidgetOnly: false,
    websiteRequired: false,
    excludePreviouslyExported: true,
  };

  if (
    !filters ||
    typeof filters !== "object" ||
    Array.isArray(filters)
  ) {
    throw validationError(
      "Invalid search filters.",
      "INVALID_ADVANCED_FILTERS"
    );
  }

  const validatedFilters = {
    ...defaultFilters,
  };

  for (const key of Object.keys(filters)) {
    if (
      !Object.hasOwn(defaultFilters, key) ||
      typeof filters[key] !== "boolean"
    ) {
      throw validationError(
        `Invalid search filter: ${key}`,
        "INVALID_ADVANCED_FILTERS"
      );
    }

    validatedFilters[key] = filters[key];
  }

  if (validatedFilters.manualWhatsAppOnly || validatedFilters.withoutChatbotOnly) {
    throw validationError("Manual WhatsApp and chatbot absence cannot be verified by the current inspector.", "FILTER_UNAVAILABLE");
  }

  // Return Validated Search Job Data
  return {
    country: market.country,
    countryCode: market.countryCode,

    niche: market.niche,
    nicheCode: market.nicheCode,

    city:
      cities.length === 1
        ? cities[0].name
        : "",

    cityIds: cities.map(
      (city) => city.geonameId
    ),

    allCities,

    admin1: admin1.trim(),

    requestedLeads,

    totalCities: cities.length,

    filters: validatedFilters,
  };
};

module.exports = {
  validateSearchJob,
};
