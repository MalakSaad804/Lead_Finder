// Short-lived website evidence for the current search only.
// Never persist Google Places content, ordinary phone numbers, or inferred WhatsApp accounts.
const { extractWhatsAppNumber } = require("./leadQualificationService");

function sourcePage(value) {
  try {
    if (typeof value !== "string" || value.length > 2048) return null;
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch { return null; }
}

function buildLiveContactEvidence(inspection) {
  if (inspection?.success !== true || !Array.isArray(inspection.whatsappContacts)) return null;
  const contacts = [];
  const seen = new Set();
  for (const contact of inspection.whatsappContacts) {
    if (!contact) continue;
    const number = extractWhatsAppNumber(contact.link);
    const pageUrl = sourcePage(contact.pageUrl);
    if (!number || number !== contact.number || !pageUrl || seen.has(number)) continue;
    contacts.push({ number, pageUrl });
    seen.add(number);
    if (contacts.length === 10) break;
  }
  if (!contacts.length) return null;
  const inspectedAt = Date.parse(inspection.inspectedAt);
  if (!Number.isFinite(inspectedAt)) return null;
  return {
    contacts,
    inspectedAt: new Date(inspectedAt).toISOString(),
    chatWidgetStatus: inspection.chatWidgetStatus === "detected" ? "detected" :
      inspection.chatWidgetStatus === "not_detected_static" && inspection.inspectionComplete === true ?
        "not_detected_static" : "unknown",
    complete: inspection.inspectionComplete === true,
  };
}

function createLiveContactCache({ ttlMs = 30 * 60 * 1000, maxEntries = 2000, now = Date.now } = {}) {
  const entries = new Map();
  const key = (user, job, result) => JSON.stringify([String(user), String(job), String(result)]);
  function prune() {
    for (const [id, entry] of entries) if (entry.expiresAt <= now()) entries.delete(id);
  }
  return {
    publish(user, job, result, evidence) {
      if (!user || !job || !result || !evidence?.contacts?.length) return;
      prune();
      const id = key(user, job, result);
      entries.delete(id);
      while (entries.size >= maxEntries && entries.size) entries.delete(entries.keys().next().value);
      if (maxEntries <= 0) return;
      entries.set(id, { evidence: structuredClone(evidence), expiresAt: now() + ttlMs });
    },
    read(user, job, result) {
      prune();
      const entry = entries.get(key(user, job, result));
      return entry ? { ...structuredClone(entry.evidence), expiresAt: new Date(entry.expiresAt).toISOString() } : null;
    },
  };
}

const liveContactCache = createLiveContactCache();
module.exports = { buildLiveContactEvidence, createLiveContactCache, liveContactCache };
