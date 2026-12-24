
const {
  searchFreeBusinesses,
} = require("./freeBusinessDiscoveryService");

const {
  discoverWikidataBusinesses,
} = require("./wikidataBusinessDiscoveryService");

const {
  discoverWebBusinesses,
} = require("./webSearchDiscoveryService");

const {
  extractBusinesses,
  deduplicateBusinesses,
} = require("./freeLeadInspectionService");

async function discoverFreeSearchBusinesses({
  country,
  city,
  niche,
  userId,
  limit = 10,
}) {
  const safeLimit = Math.min(
    50,
    Math.max(1, Math.floor(Number(limit) || 10))
  );

  const filters = {
    country,
    city,
    niche,
    userId,
    limit: safeLimit,
  };

  const responses = await Promise.allSettled([
    searchFreeBusinesses(filters),
    discoverWikidataBusinesses(filters),
    discoverWebBusinesses(filters),
  ]);

  const results = responses.map((response) =>
    response.status === "fulfilled"
      ? extractBusinesses(response.value)
      : []
  );

  const businesses = deduplicateBusinesses([
    ...results[0],
    ...results[2],
    ...results[1],
  ]).slice(0, safeLimit);

  const partial = responses.some(
    (response) =>
      response.status === "rejected" ||
      response.value?.success === false
  );

  return {
    success: businesses.length > 0 || !partial,
    country,
    city,
    niche,
    requestedLeads: safeLimit,
    total: businesses.length,
    localBusinesses: results[0].length,
    onlineBusinesses: results[1].length + results[2].length,
    webBusinesses: results[2].length,
    partial,
    businesses,
    message: businesses.length
      ? "Businesses discovered successfully."
      : partial
        ? "Business discovery partially unavailable."
        : "No businesses found.",
  };
}

module.exports = {
  discoverFreeSearchBusinesses,
};
