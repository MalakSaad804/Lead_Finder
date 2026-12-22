const { extractWhatsAppNumber } = require("./leadQualificationService");

const FREE_NICHES = Object.freeze({
  REAL_ESTATE: "Real Estate",
  CLINICS: "Clinics",
});

function publishedWhatsapp(tag) {
  if (typeof tag !== "string" || tag.length > 200) return null;
  // Only a value from the explicit OSM contact:whatsapp tag is accepted.
  const value = tag.trim();
  const phone = value.replace(/[\s()-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(phone)) return phone;
  return extractWhatsAppNumber(value);
}

function classifyNiche(tags = {}) {
  if (tags.office === "estate_agent") return "REAL_ESTATE";
  if (["clinic", "doctors"].includes(tags.amenity) ||
      ["clinic", "doctor"].includes(tags.healthcare)) return "CLINICS";
  return null;
}

function distanceKm(latitude, longitude, city) {
  const rad = Math.PI / 180;
  const dLat = (city.latitude - latitude) * rad;
  const dLon = (city.longitude - longitude) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(latitude * rad) * Math.cos(city.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function listedWebsite(value) {
  try {
    if (typeof value !== "string" || value.length > 1000) return "";
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : "";
  } catch { return ""; }
}

function normalizeFeature(feature, cities) {
  const tags = feature?.tags || {};
  const nicheCode = classifyNiche(tags);
  const number = publishedWhatsapp(tags["contact:whatsapp"]);
  const { latitude, longitude, osmId } = feature || {};
  const name = typeof tags.name === "string" ? tags.name.trim().slice(0, 200) : "";
  if (!name || !nicheCode || !number ||
      typeof osmId !== "string" || !/^(node|way)\/[1-9]\d{0,19}$/.test(osmId) ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const countryTag = typeof tags["addr:country"] === "string" ? tags["addr:country"].trim().toUpperCase() : "";
  let closest = null, km = 15;
  for (const city of cities) {
    if (countryTag && countryTag !== city.countryCode) continue;
    const d = distanceKm(latitude, longitude, city);
    if (d < km) { closest = city; km = d; }
  }
  if (!closest) return null;
  return {
    osmId, name, latitude, longitude,
    countryCode: closest.countryCode, cityId: closest.geonameId, city: closest.name,
    cityDistanceKm: Math.round(km * 10) / 10, countryTagged: Boolean(countryTag),
    nicheCode, whatsappNumber: number,
    website: listedWebsite(tags["contact:website"] || tags.website),
    address: [tags["addr:housenumber"], tags["addr:street"], tags["addr:full"]]
      .filter(value => typeof value === "string" && value.trim()).join(" ").slice(0, 300),
  };
}

function presentFeature(row) {
  return {
    id: row.osmId, name: row.name, city: row.city, cityDistanceKm: row.cityDistanceKm,
    countryTagged: row.countryTagged, niche: FREE_NICHES[row.nicheCode], whatsappNumber: row.whatsappNumber,
    latitude: row.latitude, longitude: row.longitude,
    website: row.website || "", address: row.address || "",
    whatsappStatus: "published_osm_tag", whatsappType: "unknown", chatbotStatus: "unknown",
    sourceUrl: "https://www.openstreetmap.org/" + row.osmId,
    mapLink: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(row.latitude + "," + row.longitude),
  };
}
module.exports = { FREE_NICHES, publishedWhatsapp, classifyNiche, normalizeFeature, presentFeature };
