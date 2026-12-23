const {
  searchFreeBusinesses,
} = require("./freeBusinessDiscoveryService");

const {
  discoverWikidataBusinesses,
} = require("./wikidataBusinessDiscoveryService");

const {
  inspectWebsite,
} = require("./websiteInspectorService");

const config = require("../config/searchConfig");

const MAX_LEADS = 10;
const CONCURRENCY = 2;

// Validate coordinates
const validCoordinate = (value, min, max) => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  ) {
    return false;
  }

  const number = Number(value);

  return (
    Number.isFinite(number) &&
    number >= min &&
    number <= max
  );
};

// Normalize website hostname
const getHostname = (website) => {
  try {
    return new URL(website)
      .hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return null;
  }
};

// Default business result
const defaultResult = (
  business,
  status = "Not inspected"
) => ({
  ...business,

  phone: business.phone || "",
  address: business.address || "",

  latitude: business.latitude ?? null,
  longitude: business.longitude ?? null,

  businessPhones: [],
  businessAddresses: [],
  businessLocations: [],

  phoneSource: null,
  addressSource: null,
  locationSource: null,

  contactVerified: false,

  whatsappFound: null,
  whatsappNumber: null,
  whatsappLink: null,
  whatsappSource: null,
  whatsappEvidenceUrl: null,
  whatsappContacts: [],

  whatsappVerified: false,
  whatsappType: "unknown",
  whatsappTypeVerified: false,
  whatsappOperationClaim: "unknown",
  whatsappClaimExcerpt: null,

  chatbotFound: null,
  chatbotName: null,
  chatWidgetStatus: "unknown",
  chatWidgets: [],

  leadScore: null,
  leadCategory: null,

  inspectionStatus: status,
  inspectionError: null,
  inspectedAt: null,
});

// Inspect individual business
const inspectBusiness = async (business) => {
  try {
    if (
      config.WEBSITE_INSPECTION_ENABLED === false
    ) {
      return {
        ...defaultResult(business, "Skipped"),
        inspectionError:
          "Website inspection is disabled.",
      };
    }

    if (!business.website) {
      return {
        ...defaultResult(business, "Skipped"),
        inspectionError: "Website unavailable.",
      };
    }

    console.log(
      "[Free Lead Inspection] Inspecting:",
      business.name
    );

    const inspection = await inspectWebsite(
      business.website
    );

    if (!inspection || inspection.success === false) {
      return {
        ...defaultResult(business, "Failed"),

        inspectionError:
          inspection?.message ||
          inspection?.error ||
          "Website inspection failed.",
      };
    }

    const hasInspectionCoordinates =
      validCoordinate(
        inspection.latitude,
        -90,
        90
      ) &&
      validCoordinate(
        inspection.longitude,
        -180,
        180
      );

    const hasBusinessCoordinates =
      validCoordinate(
        business.latitude,
        -90,
        90
      ) &&
      validCoordinate(
        business.longitude,
        -180,
        180
      );

    const latitude = hasInspectionCoordinates
      ? Number(inspection.latitude)
      : hasBusinessCoordinates
        ? Number(business.latitude)
        : null;

    const longitude = hasInspectionCoordinates
      ? Number(inspection.longitude)
      : hasBusinessCoordinates
        ? Number(business.longitude)
        : null;

    const whatsappContacts = Array.isArray(
      inspection.whatsappContacts
    )
      ? inspection.whatsappContacts
      : [];

    const primaryWhatsApp =
      whatsappContacts[0] || null;

    const whatsappNumber =
      inspection.whatsappNumber ||
      primaryWhatsApp?.number ||
      null;

    const result = {
      ...defaultResult(business),

      website:
        inspection.url ||
        business.website,

      phone:
        inspection.phone ||
        business.phone ||
        "",

      address:
        inspection.address ||
        business.address ||
        "",

      latitude,
      longitude,

      businessPhones:
        inspection.businessPhones || [],

      businessAddresses:
        inspection.businessAddresses || [],

      businessLocations:
        inspection.businessLocations || [],

      phoneSource:
        inspection.phoneSource || null,

      addressSource:
        inspection.addressSource || null,

      locationSource:
        hasInspectionCoordinates
          ? inspection.locationSource || null
          : null,

      contactVerified: false,

      whatsappFound:
        whatsappNumber
          ? true
          : inspection.inspectionComplete === true
            ? false
            : null,

      whatsappNumber,

      whatsappLink:
        inspection.whatsappLink ||
        primaryWhatsApp?.link ||
        null,

      whatsappSource:
        inspection.whatsappSource ||
        primaryWhatsApp?.source ||
        null,

      whatsappEvidenceUrl:
        inspection.whatsappEvidenceUrl ||
        primaryWhatsApp?.pageUrl ||
        null,

      whatsappContacts,

      whatsappVerified: false,

      whatsappType:
        inspection.whatsappType || "unknown",

      whatsappTypeVerified: false,

      whatsappOperationClaim:
        inspection.whatsappOperationClaim ||
        "unknown",

      whatsappClaimExcerpt:
        inspection.whatsappClaimExcerpt || null,

      chatbotFound:
        inspection.chatbotFound === true
          ? true
          : null,

      chatbotName:
        inspection.chatbotName || null,

      chatWidgetStatus:
        inspection.chatWidgetStatus ||
        "unknown",

      chatWidgets:
        inspection.chatWidgets || [],

      leadScore:
        inspection.leadScore ?? null,

      leadCategory:
        inspection.leadCategory || null,

      inspectionStatus:
        inspection.inspectionComplete === true
          ? "Completed"
          : "Partial",

      inspectionError:
        inspection.inspectionError || null,

      inspectedAt:
        inspection.inspectedAt ||
        new Date().toISOString(),
    };

    console.log(
      "[Free Lead Inspection] Completed:",
      {
        name: result.name,
        phoneFound: Boolean(result.phone),
        addressFound: Boolean(result.address),
        whatsappFound: result.whatsappFound,
        chatbotFound: result.chatbotFound,
        status: result.inspectionStatus,
      }
    );

    return result;

  } catch (error) {
    console.error(
      "[Free Lead Inspection Error]",
      business.name,
      error.message
    );

    return {
      ...defaultResult(business, "Failed"),
      inspectionError: error.message,
    };
  }
};

// Extract businesses from discovery response
const extractBusinesses = (result) => {
  if (Array.isArray(result)) {
    return result;
  }

  if (result?.success === false) {
    return [];
  }

  for (const key of [
    "businesses",
    "leads",
    "results",
    "data",
  ]) {
    if (Array.isArray(result?.[key])) {
      return result[key];
    }
  }

  return [];
};

// Remove duplicate business websites
const deduplicateBusinesses = (businesses) => {
  const seen = new Set();

  return businesses.filter((business) => {
    if (!business || !business.name) {
      return false;
    }

    const key =
      getHostname(business.website) ||
      business.wikidataId ||
      String(business.id || business.name);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;
  });
};

// Automatic business discovery and inspection
const searchAndInspectFreeLeads = async ({
  country,
  city,
  niche,
  userId,
  limit = 5,
}) => {
  const startedAt = Date.now();

  const requestedLimit = Number(limit);

  const safeLimit = Math.min(
    MAX_LEADS,
    Math.max(
      1,
      Number.isFinite(requestedLimit)
        ? Math.floor(requestedLimit)
        : 5
    )
  );

  const filters = {
    country,
    city,
    niche,
    userId,
    limit: safeLimit,
  };

  console.log(
    "[Free Lead Search] Started:",
    {
      country,
      city,
      niche,
      limit: safeLimit,
    }
  );

  // Search independent sources
  const [localResponse, onlineResponse] =
    await Promise.allSettled([
      searchFreeBusinesses(filters),
      discoverWikidataBusinesses(filters),
    ]);

  const localBusinesses =
    localResponse.status === "fulfilled"
      ? extractBusinesses(localResponse.value)
      : [];

  const onlineBusinesses =
    onlineResponse.status === "fulfilled"
      ? extractBusinesses(onlineResponse.value)
      : [];

  const onlineFailed =
    onlineResponse.status === "rejected" ||
    onlineResponse.value?.success === false;

  const localFailed =
    localResponse.status === "rejected" ||
    localResponse.value?.success === false;

  console.log(
    "[Free Lead Discovery]",
    {
      localBusinesses: localBusinesses.length,
      onlineBusinesses: onlineBusinesses.length,
      localFailed,
      onlineFailed,
    }
  );

  const businesses = deduplicateBusinesses([
    ...localBusinesses,
    ...onlineBusinesses,
  ]).slice(0, safeLimit);

  if (
    businesses.length === 0 &&
    (onlineFailed || localFailed)
  ) {
    return {
      success: false,
      message:
        "Business discovery is temporarily unavailable.",
      total: 0,
      leads: [],
    };
  }

  const leads = [];

  // Inspect websites in small concurrent batches
  for (
    let index = 0;
    index < businesses.length;
    index += CONCURRENCY
  ) {
    const batch = businesses.slice(
      index,
      index + CONCURRENCY
    );

    const inspectedBatch = await Promise.all(
      batch.map(inspectBusiness)
    );

    leads.push(...inspectedBatch);
  }

  const response = {
    success: true,

    country,
    city,
    niche,

    total: leads.length,

    localBusinesses:
      localBusinesses.length,

    onlineBusinesses:
      onlineBusinesses.length,

    phoneLeads: leads.filter(
      (lead) => Boolean(lead.phone)
    ).length,

    addressLeads: leads.filter(
      (lead) => Boolean(lead.address)
    ).length,

    locationLeads: leads.filter(
      (lead) =>
        lead.latitude !== null &&
        lead.longitude !== null
    ).length,

    whatsappLeads: leads.filter(
      (lead) => lead.whatsappFound === true
    ).length,

    chatbotLeads: leads.filter(
      (lead) => lead.chatbotFound === true
    ).length,

    completed: leads.filter(
      (lead) =>
        lead.inspectionStatus === "Completed"
    ).length,

    partial: leads.filter(
      (lead) =>
        lead.inspectionStatus === "Partial"
    ).length,

    failed: leads.filter(
      (lead) =>
        lead.inspectionStatus === "Failed"
    ).length,

    skipped: leads.filter(
      (lead) =>
        lead.inspectionStatus === "Skipped"
    ).length,

    duration: Date.now() - startedAt,

    leads,
  };

  console.log(
    "[Free Lead Search] Finished:",
    {
      total: response.total,
      phoneLeads: response.phoneLeads,
      addressLeads: response.addressLeads,
      whatsappLeads: response.whatsappLeads,
      chatbotLeads: response.chatbotLeads,
      completed: response.completed,
      failed: response.failed,
    }
  );

  return response;
};

// Export functions for independent background worker
module.exports = {
  searchAndInspectFreeLeads,
  inspectBusiness,
  extractBusinesses,
  deduplicateBusinesses,
};