const {
  searchAndInspectFreeLeads,
} = require("../services/freeLeadInspectionService");

const {
  cacheFreeLead,
  getCacheStats,
} = require("../services/freeLeadCacheService");

// Search Free Leads
const searchFreeLeads = async (req, res) => {
  try {
    const {
      country,
      city,
      niche,
      limit,
    } = req.body || {};

    // Validate Search Filters
    if (
      ![country, city, niche].every(
        (value) =>
          typeof value === "string" &&
          value.trim().length > 0 &&
          value.trim().length <= 150
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Valid country, city and niche are required.",
      });
    }

    // Validate Authenticated User
    const userId =
      req.user?._id || req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Not authorized.",
      });
    }

    const searchFilters = {
      country: country.trim(),
      city: city.trim(),
      niche: niche.trim(),
    };

    console.log(
      "[Free Lead Controller] Search Started:",
      {
        ...searchFilters,
        limit,
      }
    );

    // Automatic Discovery and Inspection
    const result =
      await searchAndInspectFreeLeads({
        ...searchFilters,
        userId,
        limit,
      });

    // Handle Discovery Failure
    if (result.success === false) {
      return res.status(503).json({
        ...result,

        message:
          result.message ||
          "Business discovery is temporarily unavailable.",
      });
    }

    // Attach secure save tokens
    const attachSaveTokens = (businesses) => {
      return businesses.map((business) => {
        // Existing local/manual leads do not
        // require a new Wikidata save token.
        if (business.source !== "Wikidata") {
          return business;
        }

        const leadData = {
          ...business,
          ...searchFilters,
        };

        const cachedResult = cacheFreeLead(
          userId,
          leadData
        );

        return {
          ...leadData,
          ...(cachedResult || {}),
        };
      });
    };

    // Preserve the existing response structure
    const response = {
      ...result,
    };

    if (Array.isArray(result.leads)) {
      response.leads =
        attachSaveTokens(result.leads);

    } else if (Array.isArray(result.businesses)) {
      response.businesses =
        attachSaveTokens(result.businesses);

    } else if (Array.isArray(result.results)) {
      response.results =
        attachSaveTokens(result.results);
    }

    // Log Search Results
    console.log(
      "[Free Lead Controller] Search Result:",
      {
        success: result.success,
        total: result.total,
        onlineBusinesses:
          result.onlineBusinesses,
        localBusinesses:
          result.localBusinesses,
        whatsappLeads: result.whatsappLeads,
        chatbotLeads: result.chatbotLeads,
        cache: getCacheStats(),
      }
    );

    // Prevent caching authenticated responses
    res.set("Cache-Control", "no-store");

    return res.status(200).json(response);

  } catch (error) {
    console.error(
      "[Free Lead Controller Error]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to search free leads.",
    });
  }
};

module.exports = {
  searchFreeLeads,
};

