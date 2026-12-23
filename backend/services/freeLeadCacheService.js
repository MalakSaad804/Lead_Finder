const crypto = require("crypto");

const CACHE_TTL = 30 * 60 * 1000;
const MAX_CACHE_SIZE = 2000;

const leadCache = new Map();

function removeExpiredResults() {
  const now = Date.now();

  for (const [token, entry] of leadCache) {
    if (entry.expiresAt <= now) {
      leadCache.delete(token);
    }
  }
}

function maintainCacheSize() {
  while (leadCache.size >= MAX_CACHE_SIZE) {
    const oldestToken = leadCache.keys().next().value;
    leadCache.delete(oldestToken);
  }
}

function cacheFreeLead(userId, lead) {
  if (!userId || !lead) {
    return null;
  }

  if (
    lead.source !== "Wikidata" ||
    !/^Q[1-9]\d*$/.test(lead.wikidataId || "")
  ) {
    return null;
  }

  removeExpiredResults();
  maintainCacheSize();

  const saveToken = crypto
    .randomBytes(32)
    .toString("hex");

  const expiresAt = Date.now() + CACHE_TTL;

  leadCache.set(saveToken, {
    userId: String(userId),
    lead: structuredClone(lead),
    expiresAt,
  });

  return {
    saveToken,
    saveTokenExpiresAt:
      new Date(expiresAt).toISOString(),
  };
}

function getCachedFreeLead(userId, saveToken) {
  if (
    !userId ||
    typeof saveToken !== "string" ||
    !/^[a-f0-9]{64}$/.test(saveToken)
  ) {
    return null;
  }

  removeExpiredResults();

  const entry = leadCache.get(saveToken);

  if (!entry || entry.userId !== String(userId)) {
    return null;
  }

  return structuredClone(entry.lead);
}

function removeCachedFreeLead(userId, saveToken) {
  const entry = leadCache.get(saveToken);

  if (!entry || entry.userId !== String(userId)) {
    return false;
  }

  return leadCache.delete(saveToken);
}

function getCacheStats() {
  removeExpiredResults();

  return {
    totalCachedLeads: leadCache.size,
    maxCacheSize: MAX_CACHE_SIZE,
    expirationMinutes: CACHE_TTL / 60000,
  };
}

module.exports = {
  cacheFreeLead,
  getCachedFreeLead,
  removeCachedFreeLead,
  getCacheStats,
};
