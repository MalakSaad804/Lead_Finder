const {
  searchFreeBusinesses,
} = require("./freeBusinessDiscoveryService");

const {
  discoverWikidataBusinesses,
} = require("./wikidataBusinessDiscoveryService");

const {
  extractBusinesses,
  deduplicateBusinesses,
} = require("./freeLeadInspectionService");

const MAX_LEADS = 50;

const discoverFreeSearchBusinesses = async ({
  country,
  city,
  niche,
  userId,
  limit = 10,
}) => {
  const requestedLimit = Number(limit);

  const safeLimit = Math.min(
    MAX_LEADS,
    Math.max(
      1,
      Number.isFinite(requestedLimit)
        ? Math.floor(requestedLimit)
        : 10
    )
  );

  const filters = {
    country,
    city,
    niche,
    userId,
    limit: safeLimit,
  };

  console.log("[Background Free Discovery]", {
    country,
    city,
    niche,
    limit: safeLimit,
  });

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

  const localFailed =
    localResponse.status === "rejected" ||
    localResponse.value?.success === false;

  const onlineFailed =
    onlineResponse.status === "rejected" ||
    onlineResponse.value?.success === false;

  const businesses = deduplicateBusinesses([
    ...localBusinesses,
    ...onlineBusinesses,
  ]).slice(0, safeLimit);

  if (
    businesses.length === 0 &&
    (localFailed || onlineFailed)
  ) {
    return {
      success: false,
      message: "Business discovery temporarily unavailable.",
      total: 0,
      businesses: [],
    };
  }

  return {
    success: true,
    country,
    city,
    niche,
    requestedLeads: safeLimit,
    total: businesses.length,
    localBusinesses: localBusinesses.length,
    onlineBusinesses: onlineBusinesses.length,
    partial: localFailed || onlineFailed,
    businesses,
  };
};

module.exports = {
  discoverFreeSearchBusinesses,
};