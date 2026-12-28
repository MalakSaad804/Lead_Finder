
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
  preferWhatsApp = false,
  maxSearchRequests = 2,
  queryOffset = 0,
  excludedDomains = [],
  webOnly = false,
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
    preferWhatsApp,
    maxSearchRequests,
    queryOffset,
    excludedDomains,
  };

  const responses = await Promise.allSettled([
    webOnly ? Promise.resolve({ businesses: [] }) : searchFreeBusinesses(filters),
    webOnly ? Promise.resolve({ businesses: [] }) : discoverWikidataBusinesses(filters),
    maxSearchRequests > 0 ? discoverWebBusinesses(filters) : Promise.resolve({ businesses: [] }),
  ]);

  const results = responses.map((response) =>
    response.status === "fulfilled"
      ? extractBusinesses(response.value)
      : []
  );

  const ordered = preferWhatsApp ? [results[2], results[0], results[1]] : [results[0], results[2], results[1]];
  const businesses = deduplicateBusinesses(ordered.flat()).slice(0, safeLimit);

  const partial = responses.some(
    (response) =>
      response.status === "rejected" ||
      response.value?.success === false || response.value?.partial === true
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
    webRequests: responses[2].status === "fulfilled" ? responses[2].value?.requestsUsed || 0 : maxSearchRequests,
    webBlocked: responses[2].status === "rejected" || responses[2].value?.webBlocked === true,
    webWarning: responses[2].status === "rejected" ? "Web search request failed." : responses[2].value?.success === false ? responses[2].value.message : responses[2].value?.warning || "",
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
