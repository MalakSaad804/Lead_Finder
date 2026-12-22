const validPlaceId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,1024}$/.test(value);
const allowedMapsHosts = new Set(["maps.google.com", "www.google.com", "google.com", "maps.app.goo.gl"]);

export function businessMapLink(place) {
  try {
    const url = new URL(place.mapLink);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port && allowedMapsHosts.has(url.hostname) &&
        (!["www.google.com", "google.com"].includes(url.hostname) || /^\/maps(?:\/|$)/.test(url.pathname))) return url.href;
  } catch { /* Fall back to the official Maps URL. */ }
  const id = place.googlePlaceId || place.id;
  const params = new URLSearchParams({ api: "1" });
  if (validPlaceId(id)) {
    params.set("query", place.name || "Business");
    params.set("query_place_id", id);
  } else if (Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90 &&
      Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180) {
    params.set("query", `${place.latitude},${place.longitude}`);
  } else return "";
  return "https://www.google.com/maps/search/?" + params;
}

export function embeddedBusinessMap(place, publicKey) {
  const id = place.googlePlaceId || place.id;
  if (typeof publicKey !== "string" || !publicKey.trim() || !validPlaceId(id)) return "";
  return "https://www.google.com/maps/embed/v1/place?" + new URLSearchParams({
    key: publicKey.trim(), q: "place_id:" + id,
  });
}

// Only independently inspected website evidence, never Google's phone field.
// The association is user-asserted and kept in memory for this page session.
export function summarizeCardEvidence(report) {
  if (report?.success !== true) return null;
  const contacts = Array.isArray(report.whatsappContacts) ? report.whatsappContacts.filter(contact =>
    typeof contact.number === "string" && /^\+[1-9]\d{7,14}$/.test(contact.number) &&
    typeof contact.pageUrl === "string"
  ).map(({ number, pageUrl }) => ({ number, pageUrl })) : [];
  return {
    contacts,
    widgetStatus: report.chatWidgetStatus === "detected" ? "Detected" :
      report.chatWidgetStatus === "not_detected_static" ? "Not detected on inspected static pages" : "Unknown",
    inspectedAt: report.inspectedAt || null,
    complete: report.inspectionComplete === true,
  };
}
