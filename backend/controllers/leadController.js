
const Lead = require("../models/Lead");
const mongoose = require("mongoose");

const {
  parsePhoneNumberFromString,
} = require("libphonenumber-js/max");

// =====================================
// 1. Helper Functions
// =====================================

const normalizeText = (value = "") => {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
};

const escapeRegex = (value = "") => {
  return String(value).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

const validText = value =>
  typeof value === "string" &&
  value.trim().length > 0;

const cleanText = (value, max = 500) =>
  typeof value === "string"
    ? value.trim().slice(0, max)
    : "";

const safeUrl = value => {
  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return "";
    }

    return url.href.slice(0, 2048);
  } catch {
    return "";
  }
};

const normalizePhone = value => {
  try {
    const text = cleanText(value, 100);

    if (!/^\+[1-9]\d{7,14}$/.test(text)) {
      return null;
    }

    const phone = parsePhoneNumberFromString(text);

    return phone?.isValid()
      ? phone.number
      : null;
  } catch {
    return null;
  }
};

const validCoordinate = (value, min, max) => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) &&
    number >= min &&
    number <= max
    ? number
    : null;
};

const validStatuses = [
  "New Lead",
  "Hot Lead",
  "Qualified",
];

const getUserId = req =>
  req.user?._id || req.user?.id;

function uniqueRecords(records, key) {
  const seen = new Set();

  return records.filter(item => {
    const value = String(item[key] || "")
      .toLowerCase()
      .trim();

    if (!value || seen.has(value)) {
      return false;
    }

    seen.add(value);

    return true;
  });
}

// =====================================
// 2. Duplicate Lead Detection
// =====================================

const findDuplicateLead = async ({
  name,
  country,
  city,
  niche,
  userId,
  excludeId,
}) => {
  const filters = {
    user: userId,

    source: {
      $ne: "Google Places",
    },

    country: new RegExp(
      `^${escapeRegex(country.trim())}$`,
      "i"
    ),

    city: new RegExp(
      `^${escapeRegex(city.trim())}$`,
      "i"
    ),

    niche: new RegExp(
      `^${escapeRegex(niche.trim())}$`,
      "i"
    ),
  };

  if (excludeId) {
    filters._id = { $ne: excludeId };
  }

  const existingLeads = await Lead.find(filters);

  return existingLeads.find(
    lead =>
      normalizeText(lead.name) ===
      normalizeText(name)
  );
};

// =====================================
// 3. Sanitize Published Contact Evidence
// =====================================

function sanitizeWhatsAppContacts(records) {
  if (!Array.isArray(records)) return [];

  const contacts = [];

  for (const item of records.slice(0, 20)) {
    const number = normalizePhone(item?.number);
    const pageUrl = safeUrl(item?.pageUrl);

    if (!number || !pageUrl) continue;

    contacts.push({
      number,
      link: `https://wa.me/${number.slice(1)}`,
      pageUrl,

      source:
        cleanText(item.source, 100) ||
        "published_link",

      verified: false,
    });
  }

  return uniqueRecords(contacts, "number");
}

function sanitizeBusinessPhones(records) {
  if (!Array.isArray(records)) return [];

  const phones = [];

  for (const item of records.slice(0, 20)) {
    const number = normalizePhone(item?.number);
    const pageUrl = safeUrl(item?.pageUrl);

    if (!number || !pageUrl) continue;

    phones.push({
      number,
      pageUrl,

      source: cleanText(item.source, 100),

      countryContext:
        /^[A-Z]{2}$/.test(
          item.countryContext || ""
        )
          ? item.countryContext
          : null,

      verified: false,
    });
  }

  return uniqueRecords(phones, "number");
}

function sanitizeBusinessAddresses(records) {
  if (!Array.isArray(records)) return [];

  const addresses = [];

  for (const item of records.slice(0, 10)) {
    const address = cleanText(item?.address);
    const pageUrl = safeUrl(item?.pageUrl);

    if (!address || !pageUrl) continue;

    addresses.push({
      address,
      pageUrl,
      source: cleanText(item.source, 100),
      verified: false,
    });
  }

  return uniqueRecords(addresses, "address");
}

function sanitizeBusinessLocations(records) {
  if (!Array.isArray(records)) return [];

  const locations = [];
  const seen = new Set();

  for (const item of records.slice(0, 10)) {
    const latitude = validCoordinate(
      item?.latitude,
      -90,
      90
    );

    const longitude = validCoordinate(
      item?.longitude,
      -180,
      180
    );

    const pageUrl = safeUrl(item?.pageUrl);

    if (
      latitude === null ||
      longitude === null ||
      !pageUrl
    ) {
      continue;
    }

    const key = `${latitude},${longitude}`;

    if (seen.has(key)) continue;

    seen.add(key);

    locations.push({
      latitude,
      longitude,
      pageUrl,
      source: cleanText(item.source, 100),
      verified: false,
    });
  }

  return locations;
}

// =====================================
// 4. Prepare Wikidata Lead Data
// =====================================

function prepareWikidataData(body) {
  const website = safeUrl(body.website);

  const whatsappContacts =
    sanitizeWhatsAppContacts(
      body.whatsappContacts
    );

  const businessPhones =
    sanitizeBusinessPhones(
      body.businessPhones
    );

  const businessAddresses =
    sanitizeBusinessAddresses(
      body.businessAddresses
    );

  const businessLocations =
    sanitizeBusinessLocations(
      body.businessLocations
    );

  const primaryPhone =
    businessPhones.find(
      item => item.source === "json_ld"
    ) ||
    businessPhones.find(
      item => item.source === "json_ld_contact"
    ) ||
    businessPhones[0] ||
    null;

  const primaryAddress =
    businessAddresses.length === 1
      ? businessAddresses[0]
      : null;

  const primaryLocation =
    businessLocations.length === 1
      ? businessLocations[0]
      : null;

  const primaryWhatsApp =
    whatsappContacts[0] || null;

  const allowedInspectionStatuses = [
    "Not inspected",
    "Pending",
    "Completed",
    "Partial",
    "Failed",
    "Skipped",
  ];

  const inspectionStatus =
    allowedInspectionStatuses.includes(
      body.inspectionStatus
    )
      ? body.inspectionStatus
      : "Not inspected";

  const inspected = [
    "Completed",
    "Partial",
  ].includes(inspectionStatus);

  const inspectedAt = body.inspectedAt
    ? new Date(body.inspectedAt)
    : null;

  const validInspectionDate =
    inspectedAt &&
    !Number.isNaN(inspectedAt.getTime()) &&
    inspectedAt.getTime() <= Date.now();

  // Recalculate score on the server.
  // Unverified contacts cannot qualify as Hot.
  const leadScore = inspected
    ? (website ? 20 : 0) +
      (primaryWhatsApp ? 40 : 0)
    : null;

  const leadCategory =
    leadScore === null
      ? null
      : leadScore >= 60
      ? "Warm"
      : "Cold";

  return {
    name: cleanText(body.name),

    wikidataId: cleanText(
      body.wikidataId,
      40
    ),

    sourceUrl: body.source === "Web Search" ? safeUrl(body.sourceUrl) : `https://www.wikidata.org/wiki/${body.wikidataId.trim()}`,

    identityVerified: false,

    website,

    // Phone evidence
    phone: primaryPhone?.number || "",

    businessPhones,

    phoneSource:
      primaryPhone?.pageUrl || null,

    // Address evidence
    address: primaryAddress?.address || "",

    businessAddresses,

    addressSource:
      primaryAddress?.pageUrl || null,

    contactVerified: false,

    // Location evidence
    latitude:
      primaryLocation?.latitude ?? null,

    longitude:
      primaryLocation?.longitude ?? null,

    businessLocations,

    locationSource:
      primaryLocation?.pageUrl || null,

    mapLink: "",

    // WhatsApp evidence
    whatsappFound: primaryWhatsApp
      ? true
      : inspected
      ? false
      : null,

    whatsappNumber:
      primaryWhatsApp?.number || null,

    whatsappLink:
      primaryWhatsApp?.link || null,

    whatsappContacts,

    whatsappSource:
      primaryWhatsApp?.source || null,

    whatsappEvidenceUrl:
      primaryWhatsApp?.pageUrl || null,

    whatsappVerified: false,

    whatsappType: "unknown",

    whatsappTypeVerified: false,

    whatsappOperationClaim: "unknown",

    whatsappClaimExcerpt: null,

    // Chatbot evidence
    chatbotFound:
      inspected && body.chatbotFound === true
        ? true
        : null,

    chatbotName:
      inspected && body.chatbotFound === true
        ? cleanText(body.chatbotName, 100) || null
        : null,

    chatWidgetStatus: inspected
      ? cleanText(body.chatWidgetStatus, 100) ||
        "unknown"
      : "unknown",

    // Lead qualification
    leadScore,

    leadCategory,

    // Inspection details
    inspectionStatus,

    inspectionError:
      cleanText(body.inspectionError) || null,

    inspectedAt:
      validInspectionDate
        ? inspectedAt
        : null,
  };
}

// =====================================
// 5. GET: Logged-in User's Leads
// =====================================

const getLeads = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const {
      country,
      city,
      niche,
      status,
      source,
    } = req.query;

    const filters = {
      user: userId,
    };

    if (validText(country)) {
      filters.country = country.trim();
    }

    if (validText(city)) {
      filters.city = city.trim();
    }

    if (validText(niche)) {
      filters.niche = niche.trim();
    }

    if (validText(status)) {
      filters.status = status.trim();
    }

    if (validText(source)) {
      filters.source = source.trim();
    }

    const leads = await Lead.find(filters).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      totalLeads: leads.length,
      leads,
    });

  } catch (error) {
    console.error(
      "Get Leads Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve leads.",
    });
  }
};

// =====================================
// 6. POST: Create Lead
// =====================================

const createLead = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    let body = req.body || {};

    // Secure background search result saving
    if (body.freeSearchResultId !== undefined) {
      const resultId = body.freeSearchResultId;

      if (
        !["Wikidata", "Web Search"].includes(body.source) ||
        body.saveToken !== undefined ||
        typeof resultId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(resultId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid free search result reference.",
        });
      }

      const FreeSearchResult =
        require("../models/FreeSearchResult");

      const result = await FreeSearchResult.findOne({
        _id: resultId,
        user: userId,
        source: body.source,
      }).lean();

      if (!result) {
        return res.status(404).json({
          success: false,
          message: "Search result not found.",
        });
      }

      const evidence =
        result.evidence &&
        typeof result.evidence === "object"
          ? result.evidence
          : {};

      body = {
        ...evidence,
        ...result,
        source: result.source,
        status: "New Lead",
      };
    }


    if (
      body.freeSearchResultId === undefined &&
      req.body?.freeSearchResultId === undefined &&
      (
        body.source === "Wikidata" ||
        body.saveToken !== undefined
      )
    ) {
      const {
        getCachedFreeLead,
      } = require("../services/freeLeadCacheService");

      const cachedLead = getCachedFreeLead(
        userId,
        body.saveToken
      );

      if (!cachedLead) {
        return res.status(400).json({
          success: false,
          message:
            "Search result expired or invalid. Please search again.",
        });
      }

      body = {
        ...cachedLead,
        source: "Wikidata",
        status: "New Lead",
      };
    }

    const {
      name,
      country,
      city,
      niche,
      status = "New Lead",
      address,
      phone,
      website,
      latitude,
      longitude,
      mapLink,
      googlePlaceId,
      wikidataId,
      source = "Manual",
    } = body;

    if (
      !validText(country) ||
      !validText(city) ||
      !validText(niche)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Country, city and niche are required.",
      });
    }

    if (
      ![
        "Manual",
        "Google Places",
        "Wikidata", "Web Search",
      ].includes(source)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead source.",
      });
    }

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead status.",
      });
    }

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

    if (
      source !== "Wikidata" &&
      wikidataId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Wikidata ID requires Wikidata source.",
      });
    }

    const leadData = {
      country: cleanText(country, 150),
      city: cleanText(city, 150),
      niche: cleanText(niche, 150),
      status,
      source,
      user: userId,
    };

    // ---------------------------------
    // Google Places Lead
    // ---------------------------------

    if (source === "Google Places") {
      if (!validText(googlePlaceId)) {
        return res.status(400).json({
          success: false,
          message: "Google Place ID is required.",
        });
      }

      const duplicate = await Lead.findOne({
        user: userId,
        googlePlaceId: googlePlaceId.trim(),
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "This Google Places lead already exists in your account.",
          lead: duplicate,
        });
      }

      // Preserve Google Places storage restrictions.
      leadData.googlePlaceId =
        googlePlaceId.trim();

    } else {
      // ---------------------------------
      // Manual and Wikidata Leads
      // ---------------------------------

      if (!validText(name)) {
        return res.status(400).json({
          success: false,
          message: "Business name is required.",
        });
      }

      if (source === "Wikidata") {
        if (
          !validText(wikidataId) ||
          !/^Q[1-9]\d{0,38}$/.test(
            wikidataId.trim()
          )
        ) {
          return res.status(400).json({
            success: false,
            message: "Valid Wikidata ID is required.",
          });
        }

        if (!safeUrl(website)) {
          return res.status(400).json({
            success: false,
            message: "Valid business website is required.",
          });
        }

        const duplicateWikidata =
          await Lead.findOne({
            user: userId,
            source: "Wikidata",
            wikidataId: wikidataId.trim(),
          });

        if (duplicateWikidata) {
          return res.status(409).json({
            success: false,
            message:
              "This business is already saved in My Leads.",
            lead: duplicateWikidata,
          });
        }
      }

      const duplicate = await findDuplicateLead({
        name,
        country,
        city,
        niche,
        userId,
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "This lead already exists in your account.",
          lead: duplicate,
        });
      }

      // Discovered lead
      if (["Wikidata", "Web Search"].includes(source)) {
        Object.assign(
          leadData,
          prepareWikidataData(body)
        );

        leadData.status = "New Lead";

      } else {
        // Manual lead
        Object.assign(leadData, {
          name: cleanText(name),
          address: cleanText(address),
          phone: cleanText(phone, 100),
          website: safeUrl(website),

          latitude: validCoordinate(
            latitude,
            -90,
            90
          ),

          longitude: validCoordinate(
            longitude,
            -180,
            180
          ),

          mapLink: safeUrl(mapLink),
        });
      }
    }

    const newLead = await Lead.create(leadData);

    return res.status(201).json({
      success: true,
      message: "Lead Created Successfully!",
      lead: newLead,
    });

  } catch (error) {
    console.error(
      "Create Lead Error:",
      error.message
    );

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "This lead already exists in your account.",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead information.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create lead.",
    });
  }
};

// =====================================
// 7. PUT: Update Lead
// =====================================

const updateLead = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead ID.",
      });
    }

    const body = req.body || {};

    const {
      name,
      country,
      city,
      niche,
      status,
      address,
      phone,
      website,
      latitude,
      longitude,
      mapLink,
    } = body;

    const existingLead = await Lead.findOne({
      _id: req.params.id,
      user: userId,
    });

    if (!existingLead) {
      return res.status(404).json({
        success: false,
        message: "Lead Not Found!",
      });
    }

    // Protect source identity
    const identityFields = [
      "source",
      "googlePlaceId",
      "wikidataId",
      "sourceUrl",
      "user",
    ];

    if (
      identityFields.some(
        field => body[field] !== undefined
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Lead source and identity cannot be changed.",
      });
    }

    if (status !== undefined) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid lead status.",
        });
      }

      existingLead.status = status;
    }

    // Google Places and Wikidata:
    // Allow status updates only.
    if (
      ["Google Places", "Wikidata", "Web Search"].includes(
        existingLead.source
      )
    ) {
      const restrictedFields = Object.keys(body)
        .filter(key => key !== "status");

      if (restrictedFields.length > 0) {
        return res.status(400).json({
          success: false,
          message:
            "Only status updates are allowed for discovered leads.",
        });
      }

    } else {
      // Manual Lead Updates
      const updatedValues = {
        name: name ?? existingLead.name,
        country: country ?? existingLead.country,
        city: city ?? existingLead.city,
        niche: niche ?? existingLead.niche,
      };

      if (
        !validText(updatedValues.name) ||
        !validText(updatedValues.country) ||
        !validText(updatedValues.city) ||
        !validText(updatedValues.niche)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Name, country, city and niche are required.",
        });
      }

      const duplicate = await findDuplicateLead({
        ...updatedValues,
        userId,
        excludeId: req.params.id,
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "Another lead with these details already exists.",
        });
      }

      const allowedUpdates = {
        name,
        country,
        city,
        niche,
        address,
        phone,
        website,
        latitude,
        longitude,
        mapLink,
      };

      for (const [key, value] of Object.entries(
        allowedUpdates
      )) {
        if (value === undefined) continue;

        if (
          key === "website" ||
          key === "mapLink"
        ) {
          existingLead[key] = safeUrl(value);

        } else if (key === "latitude") {
          existingLead[key] =
            validCoordinate(value, -90, 90);

        } else if (key === "longitude") {
          existingLead[key] =
            validCoordinate(value, -180, 180);

        } else {
          existingLead[key] = cleanText(value);
        }
      }
    }

    const updatedLead = await existingLead.save();

    return res.status(200).json({
      success: true,
      message: "Lead Updated Successfully!",
      lead: updatedLead,
    });

  } catch (error) {
    console.error(
      "Update Lead Error:",
      error.message
    );

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Duplicate lead detected.",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead information.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update lead.",
    });
  }
};

// =====================================
// 8. DELETE: Delete Lead
// =====================================

const deleteLead = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead ID.",
      });
    }

    const deletedLead =
      await Lead.findOneAndDelete({
        _id: req.params.id,
        user: userId,
      });

    if (!deletedLead) {
      return res.status(404).json({
        success: false,
        message: "Lead Not Found!",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Lead Deleted Successfully!",
    });

  } catch (error) {
    console.error(
      "Delete Lead Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to delete lead.",
    });
  }
};

// =====================================
// 9. Export Controllers
// =====================================

module.exports = {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
};



