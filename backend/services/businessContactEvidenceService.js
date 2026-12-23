const {
  parsePhoneNumberFromString,
  isSupportedCountry,
} = require("libphonenumber-js/max");

// Normalize Arabic and Persian digits
function normalizeDigits(value) {
  return String(value || "")
    .replace(/[Ù -Ù©]/g, char =>
      String(char.charCodeAt(0) - 1632)
    )
    .replace(/[Û°-Û¹]/g, char =>
      String(char.charCodeAt(0) - 1776)
    );
}

// Decode HTML entities
function decodeEntities(value) {
  const entities = {
    amp: "&",
    nbsp: " ",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
  };

  return String(value || "").replace(
    /&(#x[0-9a-f]+|#\d+|amp|nbsp|quot|apos|lt|gt);/gi,
    (match, code) => {
      const key = code.toLowerCase();

      if (Object.hasOwn(entities, key)) {
        return entities[key];
      }

      const number = key.startsWith("#x")
        ? parseInt(key.slice(2), 16)
        : parseInt(key.slice(1), 10);

      try {
        return String.fromCodePoint(number);
      } catch {
        return "";
      }
    }
  );
}

// Clean text
function cleanText(value, maxLength = 500) {
  if (typeof value !== "string") return "";

  return normalizeDigits(
    decodeEntities(
      value.replace(/<[^>]*>/g, " ")
    )
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

// Country mapping
const countryNames = {
  "saudi arabia": "SA",
  "kingdom of saudi arabia": "SA",
  "ksa": "SA",
  "Ø§Ù„Ø³Ø¹ÙˆØ¯ÙŠØ©": "SA",
  "Ø§Ù„Ù…Ù…Ù„ÙƒØ© Ø§Ù„Ø¹Ø±Ø¨ÙŠØ© Ø§Ù„Ø³Ø¹ÙˆØ¯ÙŠØ©": "SA",

  "pakistan": "PK",
  "Ù¾Ø§Ú©Ø³ØªØ§Ù†": "PK",

  "united arab emirates": "AE",
  "uae": "AE",
  "Ø§Ù„Ø¥Ù…Ø§Ø±Ø§Øª": "AE",

  "united kingdom": "GB",
  "uk": "GB",

  "united states": "US",
  "united states of america": "US",
  "usa": "US",

  "afghanistan": "AF",
  "india": "IN",
  "qatar": "QA",
  "oman": "OM",
  "kuwait": "KW",
  "bahrain": "BH",
  "turkey": "TR",
  "egypt": "EG",
  "germany": "DE",
  "france": "FR",
  "canada": "CA",
  "australia": "AU",
  "bangladesh": "BD",
  "malaysia": "MY",
  "indonesia": "ID",
};

// Normalize country code
function normalizeCountry(value) {
  if (value && typeof value === "object") {
    value = value.name || value.identifier;
  }

  const text = cleanText(value);

  if (!text) return null;

  const code =
    countryNames[text.toLowerCase()] ||
    text.toUpperCase();

  return /^[A-Z]{2}$/.test(code) &&
    isSupportedCountry(code)
    ? code
    : null;
}

// Detect country from website domain
function detectDomainCountry(pageUrl) {
  try {
    const hostname =
      new URL(pageUrl).hostname.toLowerCase();

    const suffix =
      hostname.split(".").pop().toUpperCase();

    if (suffix === "UK") return "GB";

    return normalizeCountry(suffix);
  } catch {
    return null;
  }
}

// Normalize international and local phone numbers
function normalizePhone(value, country = null) {
  try {
    let text = cleanText(value, 100)
      .replace(/^tel:/i, "")
      .replace(/^00/, "+")
      .replace(/[\u200e\u200f\u061c]/g, "");

    // Remove telephone extension
    text = text.replace(
      /(?:;ext=|\s+ext\.?\s*|\s+x\s*)\d+$/i,
      ""
    );

    if (!/^\+?[\d\s().-]+$/.test(text)) {
      return null;
    }

    if (!text.startsWith("+") && !country) {
      return null;
    }

    const phone = parsePhoneNumberFromString(
      text,
      country || undefined
    );

    if (!phone || !phone.isValid()) {
      return null;
    }

    return phone.number;
  } catch {
    return null;
  }
}

// English and Arabic street indicators
const streetPattern =
  /\b(?:street|st\.?|road|rd\.?|avenue|ave\.?|boulevard|blvd\.?|lane|building|tower|floor|suite|office|block|plot)\b|Ø´Ø§Ø±Ø¹|Ø·Ø±ÙŠÙ‚|Ù…Ø¨Ù†Ù‰|Ø¨Ø±Ø¬|Ø·Ø§Ø¨Ù‚|Ù…ÙƒØªØ¨|Ø¹Ù…Ø§Ø±Ø©|Ù‚Ø·Ø¹Ø©/i;

// Validate detailed address
function isDetailedAddress(value) {
  const text = cleanText(value);

  if (text.length < 8) return false;

  if (streetPattern.test(text)) {
    return true;
  }

  // Address with building number and locality
  return (
    /\d/.test(text) &&
    /[a-z\u0600-\u06ff]/i.test(text) &&
    text.includes(",")
  );
}

// Format structured address
function formatAddress(address) {
  if (typeof address === "string") {
    const text = cleanText(address);

    return isDetailedAddress(text)
      ? text
      : "";
  }

  if (!address || typeof address !== "object") {
    return "";
  }

  const street = cleanText(
    address.streetAddress
  );

  // Do not treat country or city alone
  // as a complete business address.
  if (!street) return "";

  if (
    !isDetailedAddress(street) &&
    !(
      /\d/.test(street) &&
      /[a-z\u0600-\u06ff]/i.test(street)
    )
  ) {
    return "";
  }

  return [
    street,
    address.addressLocality,
    address.addressRegion,
    String(address.postalCode || ""),
    typeof address.addressCountry === "object"
      ? address.addressCountry?.name
      : address.addressCountry,
  ]
    .map(value => cleanText(value))
    .filter(Boolean)
    .filter(
      (value, index, values) =>
        values.findIndex(
          item =>
            item.toLowerCase() ===
            value.toLowerCase()
        ) === index
    )
    .join(", ");
}

// Validate coordinates
function coordinate(value, min, max) {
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
}

// Supported structured business types
const businessTypes = new Set([
  "Organization",
  "Corporation",
  "LocalBusiness",
  "RealEstateAgent",
  "Restaurant",
  "Hotel",
  "Store",
  "Hospital",
  "MedicalBusiness",
  "ProfessionalService",
  "FinancialService",
  "TravelAgency",
  "SoftwareCompany",
  "Dentist",
  "Pharmacy",
  "AutoDealer",
  "LegalService",
  "HomeAndConstructionBusiness",
  "EducationalOrganization",
  "ShoppingCenter",
  "LodgingBusiness",
  "FoodEstablishment",
  "BankOrCreditUnion",
  "HealthAndBeautyBusiness",
]);

// Extract contact evidence
function extractBusinessContactEvidence(
  html,
  pageUrl
) {
  const source = String(html || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ""
    );

  const phones = new Map();
  const addresses = new Map();
  const locations = [];
  const pendingPhones = [];
  const countries = new Set();

  const domainCountry =
    detectDomainCountry(pageUrl);

  function addPhone(value, method, country = null) {
    if (
      typeof value !== "string" ||
      pendingPhones.length >= 100
    ) {
      return;
    }

    pendingPhones.push({
      value,
      method,
      country,
    });
  }

  function addAddress(value, method) {
    const address = formatAddress(value);

    if (!address || addresses.size >= 20) {
      return;
    }

    const key = address
      .toLowerCase()
      .replace(/[.,]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (addresses.has(key)) return;

    addresses.set(key, {
      address,
      pageUrl,
      source: method,
      verified: false,
    });
  }

  // =====================================
  // 1. JSON-LD Structured Business Data
  // =====================================

  let visited = 0;

  function inspectNode(node, depth = 0) {
    if (!node || depth > 12 || visited >= 2000) {
      return;
    }

    visited++;

    if (Array.isArray(node)) {
      for (const item of node) {
        inspectNode(item, depth + 1);
      }

      return;
    }

    if (typeof node !== "object") return;

    const types = [node["@type"]]
      .flat()
      .filter(Boolean)
      .map(type =>
        String(type).split(/[\/#]/).pop()
      );

    const isBusiness = types.some(type =>
      businessTypes.has(type)
    );

    if (isBusiness) {
      const nodeCountries = new Set();

      for (const address of [node.address].flat()) {
        if (!address) continue;

        const country = normalizeCountry(
          address.addressCountry
        );

        if (country) {
          countries.add(country);
          nodeCountries.add(country);
        }

        addAddress(address, "json_ld");
      }

      const nodeCountry =
        nodeCountries.size === 1
          ? [...nodeCountries][0]
          : null;

      for (const phone of [node.telephone].flat()) {
        addPhone(
          phone,
          "json_ld",
          nodeCountry
        );
      }

      for (const contact of [
        node.contactPoint,
      ].flat().filter(Boolean)) {
        for (const phone of [
          contact.telephone,
        ].flat()) {
          addPhone(
            phone,
            "json_ld_contact",
            nodeCountry
          );
        }
      }

      const latitude = coordinate(
        node.geo?.latitude,
        -90,
        90
      );

      const longitude = coordinate(
        node.geo?.longitude,
        -180,
        180
      );

      if (
        latitude !== null &&
        longitude !== null &&
        locations.length < 10
      ) {
        locations.push({
          latitude,
          longitude,
          pageUrl,
          source: "json_ld",
          verified: false,
        });
      }
    }

    for (const value of Object.values(node)) {
      if (value && typeof value === "object") {
        inspectNode(value, depth + 1);
      }
    }
  }

  for (const script of source.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi
  )) {
    if (
      !/\btype\s*=\s*["']application\/ld\+json["']/i.test(
        script[1]
      )
    ) {
      continue;
    }

    try {
      inspectNode(
        JSON.parse(script[2].trim())
      );
    } catch {
      // Ignore invalid structured data
    }
  }

  // Remove non-visible content
  const visible = source.replace(
    /<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ""
  );

  // =====================================
  // 2. Published Telephone Links
  // =====================================

  for (const match of visible.matchAll(
    /<a\b[^>]*\bhref\s*=\s*["']tel:([^"']+)["'][^>]*>/gi
  )) {
    addPhone(
      decodeEntities(match[1]),
      "published_tel_link"
    );
  }

  // Preserve text boundaries
  const lines = visible
    .replace(
      /<\/(?:p|div|li|address|section|footer|h[1-6]|tr)\s*>|<br\s*\/?>/gi,
      "\n"
    )
    .replace(/<[^>]*>/g, " ")
    .split(/\r?\n/)
    .map(line => cleanText(line, 2000))
    .filter(Boolean);

  // =====================================
  // 3. English and Arabic Phone Numbers
  // =====================================

  const phonePattern =
    /(?:telephone|phone(?:\s*number)?|call\s*us|tel\.?|Ø±Ù‚Ù…\s*Ø§Ù„Ù‡Ø§ØªÙ|Ù‡Ø§ØªÙ|Ø§Ù„Ø¬ÙˆØ§Ù„|Ø¬ÙˆØ§Ù„|Ø§ØªØµÙ„\s*Ø¨Ù†Ø§)\s*[:ï¼š\-]?\s*(\+?\d[\d\s().-]{5,22}\d)/gi;

  for (const line of lines) {
    for (const match of line.matchAll(phonePattern)) {
      addPhone(
        match[1],
        "published_phone_text"
      );
    }
  }

  // =====================================
  // 4. Published HTML Address Elements
  // =====================================

  for (const match of visible.matchAll(
    /<address\b[^>]*>([\s\S]*?)<\/address\s*>/gi
  )) {
    const text = cleanText(match[1]);

    if (isDetailedAddress(text)) {
      addAddress(
        text,
        "published_address_element"
      );
    }
  }

  // =====================================
  // 5. English and Arabic Address Labels
  // =====================================

  const addressPattern =
    /^(?:office\s*address|business\s*address|address|headquarters|our\s*location|Ø§Ù„Ø¹Ù†ÙˆØ§Ù†|Ø¹Ù†ÙˆØ§Ù†\s*Ø§Ù„Ù…ÙƒØªØ¨|Ø§Ù„Ù…Ù‚Ø±\s*Ø§Ù„Ø±Ø¦ÙŠØ³ÙŠ|Ù…ÙˆÙ‚Ø¹Ù†Ø§)\s*[:ï¼š\-]?\s*(.*)$/i;

  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(
      addressPattern
    );

    if (!match) continue;

    const candidate = cleanText(
      match[1] || lines[index + 1] || ""
    );

    if (
      candidate.length <= 300 &&
      isDetailedAddress(candidate)
    ) {
      addAddress(
        candidate,
        "published_address_text"
      );
    }
  }

  // =====================================
  // 6. Resolve Local Phone Country
  // =====================================

  const structuredCountry =
    countries.size === 1
      ? [...countries][0]
      : null;

  const countryConflict =
    countries.size > 1 ||
    Boolean(
      structuredCountry &&
      domainCountry &&
      structuredCountry !== domainCountry
    );

  const defaultCountry = countryConflict
    ? null
    : structuredCountry || domainCountry;

  for (const pending of pendingPhones) {
    const country =
      pending.country || defaultCountry;

    const number = normalizePhone(
      pending.value,
      country
    );

    if (!number || phones.has(number)) {
      continue;
    }

    phones.set(number, {
      number,
      pageUrl,
      source: pending.method,
      countryContext: country || null,
      verified: false,
    });

    if (phones.size >= 20) break;
  }

  return {
    businessPhones: [...phones.values()],

    businessAddresses:
      [...addresses.values()].slice(0, 10),

    businessLocations: locations,
  };
}

// =====================================
// Combine Evidence From All Pages
// =====================================

function summarizeBusinessContactEvidence(
  pages = []
) {
  const phones = new Map();
  const addresses = new Map();
  const locations = new Map();

  for (const page of pages) {
    if (page.optedOut) continue;

    for (const phone of page.businessPhones || []) {
      if (!phones.has(phone.number)) {
        phones.set(phone.number, phone);
      }
    }

    for (const address of page.businessAddresses || []) {
      const key = address.address
        .toLowerCase()
        .replace(/[.,]/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!addresses.has(key)) {
        addresses.set(key, address);
      }
    }

    for (const location of page.businessLocations || []) {
      const key =
        `${location.latitude},${location.longitude}`;

      if (!locations.has(key)) {
        locations.set(key, location);
      }
    }
  }

  const businessPhones = [...phones.values()];
  const businessAddresses = [...addresses.values()];
  const businessLocations = [...locations.values()];

  // Prefer explicitly structured telephone evidence
  const primaryPhone =
    businessPhones.find(
      item => item.source === "json_ld"
    ) ||
    businessPhones.find(
      item => item.source === "json_ld_contact"
    ) ||
    businessPhones[0] ||
    null;

  // Do not select an arbitrary branch
  const primaryAddress =
    businessAddresses.length === 1
      ? businessAddresses[0]
      : null;

  const primaryLocation =
    businessLocations.length === 1
      ? businessLocations[0]
      : null;

  return {
    phone: primaryPhone?.number || "",

    address: primaryAddress?.address || "",

    latitude:
      primaryLocation?.latitude ?? null,

    longitude:
      primaryLocation?.longitude ?? null,

    businessPhones,

    businessAddresses,

    businessLocations,

    phoneSource:
      primaryPhone?.pageUrl || null,

    addressSource:
      primaryAddress?.pageUrl || null,

    locationSource:
      primaryLocation?.pageUrl || null,

    contactVerified: false,
  };
}

module.exports = {
  extractBusinessContactEvidence,
  summarizeBusinessContactEvidence,
};

