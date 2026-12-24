
const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

const validWebsite = (value) => {
  try {
    if (!validText(value)) return false;

    const url = new URL(value.trim());

    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      value.length <= 2048
    );
  } catch {
    return false;
  }
};

const allowedSources = [
  "Manual",
  "Google Places",
  "Wikidata", "Web Search",
];

const allowedStatuses = [
  "New Lead",
  "Hot Lead",
  "Qualified",
];

const validateLead = (req, res, next) => {
  const {
    name,
    country,
    city,
    niche,
    website,
    googlePlaceId,
    wikidataId,
    freeSearchResultId,
    saveToken,
    source = "Manual",
    status,
  } = req.body || {};

  // 1. Validate source

  if (!allowedSources.includes(source)) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead source.",
    });
  }

  // 2. Validate status

  if (
    status !== undefined &&
    !allowedStatuses.includes(status)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid lead status.",
    });
  }

  // 3. Secure Wikidata lead saving

  if (
    ["Wikidata", "Web Search"].includes(source) ||
    freeSearchResultId !== undefined ||
    saveToken !== undefined
  ) {
    if (!["Wikidata", "Web Search"].includes(source)) {
      return res.status(400).json({
        success: false,
        message: "Invalid source for free search result.",
      });
    }

    if (
      googlePlaceId !== undefined ||
      (
        freeSearchResultId !== undefined &&
        saveToken !== undefined
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Conflicting lead identifiers.",
      });
    }

    if (freeSearchResultId !== undefined) {
      if (
        typeof freeSearchResultId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(freeSearchResultId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid free search result ID.",
        });
      }

      req.body = {
        source,
        freeSearchResultId,
      };

      return next();
    }

    if (
      source !== "Wikidata" || typeof saveToken !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(saveToken)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid free lead reference is required.",
      });
    }

    req.body = {
      source,
      saveToken,
    };

    return next();
  }

  // 4. Validate required filters

  if (
    !validText(country) ||
    !validText(city) ||
    !validText(niche)
  ) {
    return res.status(400).json({
      success: false,
      message: "Country, city and niche are required.",
    });
  }

  if (
    country.trim().length > 150 ||
    city.trim().length > 150 ||
    niche.trim().length > 150
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Country, city and niche cannot exceed 150 characters.",
    });
  }

  // 5. Prevent conflicting identifiers

  if (
    source !== "Google Places" &&
    googlePlaceId
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Google Place ID requires Google Places source.",
    });
  }

  if (wikidataId) {
    return res.status(400).json({
      success: false,
      message: "Invalid Wikidata reference.",
    });
  }

  // 6. Validate Google Places lead

  if (source === "Google Places") {
    if (!validText(googlePlaceId)) {
      return res.status(400).json({
        success: false,
        message: "Google Place ID is required.",
      });
    }
  }

  // 7. Validate manual lead

  if (source === "Manual") {
    if (!validText(name)) {
      return res.status(400).json({
        success: false,
        message: "Business name is required.",
      });
    }

    if (name.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Business name is too long.",
      });
    }

    if (
      website !== undefined &&
      website !== null &&
      website !== "" &&
      !validWebsite(website)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid business website.",
      });
    }
  }

  // 8. Continue to controller

  return next();
};

module.exports = validateLead;

