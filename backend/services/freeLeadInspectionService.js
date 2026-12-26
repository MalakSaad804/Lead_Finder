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
  inspectWebsite,
} = require("./websiteInspectorService");

const {
  parsePhoneNumberFromString,
} = require("libphonenumber-js/max");

const config = require("../config/searchConfig");

const MAX_LEADS = 10;
const CONCURRENCY = 2;

// ========================================
// BLOCKED DOMAINS
// ========================================

const BLOCKED_DOMAINS = [
  "cylex-uk.co.uk",
  "find-open.co.uk",
  "findopen.co.uk",
  "register-of-charities.charitycommission.gov.uk",
  "dubizzle.qa",
  "dubizzle.com",
  "olx.com",
  "olx.com.pk",
  "arady.qa",
  "saudidir.com",
  "saudiayp.com",
  "goodfirms.co",
  "gludo.org",
  "bekarit.com",
  "cosmopolitantdaily.com",
  "bayut.sa",
  "bayut.com",
  "propertyfinder.sa",
  "propertyfinder.qa",
  "propertyfinder.ae",
  "clutch.co",
  "yellowpages.com",
  "yellowpages.com.sa",
  "yellowpages.ae",
  "yellowpages.qa",
  "yellowpages.bh",
  "tripadvisor.com",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "reddit.com",
  "quora.com",
  "medium.com",
  "youtube.com",
  "tiktok.com",
  "wikipedia.org",
  "wikidata.org",
  "google.com",
  "twitter.com",
  "x.com",
  "pinterest.com",
  "booking.com",
  "yelp.com",
  "sortlist.com",
  "glassdoor.com",
  "indeed.com",
  "crunchbase.com",
  "zoominfo.com",
  "zillow.com",
  "realtor.com",
  "justdial.com",
  "indiamart.com",
  "alibaba.com",
  "dnb.com",
  "kompass.com",
  "arabianlocal.com",
  "arabiantalks.com",
  "bahrainyellow.com",
  "bahrainbusiness.com",
  "bahrain-companies.com",
  "yell.com",
  "cybo.com",
  "bizmidlands.co.uk",
  "foursquare.com",
  "hotfrog.com",
  "brownbook.net",
  "businesslist.com.pk",
  "bahrainthisweek.com",
];

const BLOCKED_TITLE_PATTERNS = [
  /\b(?:senior lecturer|job openings?|job vacancies|findopen|cylex local search|charity information for)\b/i,
  /\s[-\u2013\u2014]\s*job\s+/i,
  /\btop\s+\d+\b/i,
  /\bbest\s+\d+\b/i,
  /\blist\s+of\b/i,
  /\bbusiness\s+directory\b/i,
  /\b(directory|directories)\b/i,
  /\byellow\s+pages\b/i,
  /\bcompany listings?\b/i,
  /\bcontact number,?\s*email address\b/i,
  /\b(companies|agencies|businesses)\s+.*\breviews\b/i,
  /\bproperties\s+for\s+sale\s+in\b/i,
  /\bapartments\s+for\s+sale\s+in\b/i,
  /\bpage\s+\d+\b/i,
  /\bjob\s+vacancies\b/i,
  /\b(investment|business|property)\s+guide\b/i,
  /\u0623\u0641\u0636\u0644\s+\d+/u,
  /\u0623\u0641\u0636\u0644\s+\u0627\u0644\u0634\u0631\u0643\u0627\u062A/u,
  /\u062F\u0644\u064A\u0644\s+\u0627\u0644\u0634\u0631\u0643\u0627\u062A/u,
  /\u0623\u0631\u0642\u0627\u0645\s+\u062A\u0648\u0627\u0635\u0644/u,
];

const BLOCKED_PATH_PATTERN =
  /(?:^|[\/_-])(blogs?|news|articles?|research|guides?|directories|directory|rankings?|reviews?|classifieds|jobs|careers|properties-for-sale|top-\d+|best-\d+)(?:[\/_-]|$)/i;

// ========================================
// CITY ALIASES
// ========================================

const CITY_ALIAS_GROUPS = [
  ["Al Khawr", "Al Khor", "Al Khour", "الخور"],
  ["Doha", "Ad Dawhah", "الدوحة"],
  ["Al Rayyan", "Ar Rayyan", "الريان"],
  ["Al Wakrah", "Al Wakra", "الوكرة"],
  ["Lusail", "لوسيل"],

  ["Dammam", "Ad Dammam", "الدمام"],
  ["Al Khobar", "Khobar", "الخبر"],
  ["Riyadh", "Ar Riyadh", "الرياض"],
  ["Jeddah", "Jiddah", "جدة"],
  ["Makkah", "Mecca", "مكة"],
  ["Madinah", "Medina", "المدينة"],
  ["Jazan", "Jizan", "جازان", "جيزان"],
  ["Abha", "أبها"],
  ["Taif", "Al Taif", "الطائف"],

  ["Manama", "Al Manamah", "المنامة"],
  ["Riffa", "East Riffa", "West Riffa", "الرفاع"],
  ["Muharraq", "Al Muharraq", "المحرق"],
  ["Isa Town", "مدينة عيسى"],
  ["Hamad Town", "مدينة حمد"],
  ["Sitra", "سترة"],
  ["Budaiya", "البديع"],
  ["Jidhafs", "جدحفص"],

  ["Dubai", "دبي"],
  ["Abu Dhabi", "أبو ظبي"],
  ["Sharjah", "الشارقة"],
  ["Ajman", "عجمان"],
  ["Muscat", "مسقط"],
  ["Kuwait City", "مدينة الكويت"],

  ["Islamabad", "اسلام آباد"],
  ["Rawalpindi", "راولپنڈی"],
  ["Lahore", "لاہور"],
  ["Karachi", "Karachi City", "کراچی"],
  ["Peshawar", "Peshawer", "پشاور"],
  ["Mardan", "مردان"],
  ["Quetta", "کوئٹہ"],
  ["Faisalabad", "فیصل آباد"],
  ["Multan", "ملتان"],

  ["Mumbai", "Bombay"],
  ["Bengaluru", "Bangalore"],
  ["Delhi", "New Delhi"],
  ["London"],
  ["Manchester"],
  ["Birmingham"],
  ["New York", "New York City", "NYC"],
  ["Los Angeles"],
  ["Chicago"],
  ["Toronto"],
  ["Vancouver"],
  ["Sydney"],
  ["Melbourne"],
  ["Istanbul", "İstanbul"],
  ["Ankara"],
  ["Kabul", "کابل"],
  ["Munich", "München"],
  ["Cologne", "Köln"],
  ["Zurich", "Zürich"],
  ["Geneva", "Genève"],
  ["Vienna", "Wien"],
  ["Prague", "Praha"],
  ["Rome", "Roma"],
  ["Florence", "Firenze"],
  ["Milan", "Milano"],
  ["Lisbon", "Lisboa"],
  ["Brussels", "Bruxelles", "Brussel"],
  ["Warsaw", "Warszawa"],
  ["Athens", "Αθήνα"],
  ["Tokyo", "東京"],
  ["Osaka", "大阪"],
  ["Seoul", "서울"],
  ["Beijing", "北京"],
  ["Shanghai", "上海"],
  ["Bangkok", "กรุงเทพมหานคร"],
  ["Cairo", "القاهرة"],

];

// ========================================
// COUNTRY HELPERS
// ========================================

const COUNTRY_ALIASES = {
  uae: "AE",
  "united arab emirates": "AE",
  "saudi arabia": "SA",
  "kingdom of saudi arabia": "SA",
  "kingdom of bahrain": "BH",
  "united kingdom": "GB",
  uk: "GB",
  usa: "US",
  "united states": "US",
  "united states of america": "US",
  turkey: "TR",
  türkiye: "TR",
};

const regionNames = new Intl.DisplayNames(
  ["en"],
  { type: "region" }
);

const COUNTRY_CODES = new Map();

for (let first = 65; first <= 90; first++) {
  for (let second = 65; second <= 90; second++) {
    const code = String.fromCharCode(
      first,
      second
    );

    const name = regionNames.of(code);

    if (name && name !== code) {
      COUNTRY_CODES.set(
        name.toLowerCase(),
        code
      );
    }
  }
}

// ========================================
// TEXT HELPERS
// ========================================

const normalizeText = (value) =>
  String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .replace(/[\u064B-\u065F\u0670]/gu, "")
    .replace(/[\u0623\u0625\u0622]/gu, "\u0627")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const containsPhrase = (text, phrase) => {
  const cleanText = normalizeText(text);
  const cleanPhrase = normalizeText(phrase);

  if (!cleanText || !cleanPhrase) {
    return false;
  }

  if (/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(cleanPhrase)) {
    return cleanText.includes(cleanPhrase);
  }

  return ` ${cleanText} `.includes(
    ` ${cleanPhrase} `
  );
};

const getCountryCode = (country) => {
  const value = String(country || "").trim();

  if (!value) return null;

  if (/^[A-Za-z]{2}$/.test(value)) {
    return value.toUpperCase();
  }

  const key = value.toLowerCase();

  return (
    COUNTRY_ALIASES[key] ||
    COUNTRY_CODES.get(key) ||
    null
  );
};

const getCityAliases = (city) => {
  const normalized = normalizeText(city);

  return (
    CITY_ALIAS_GROUPS.find((group) =>
      group.some(
        (alias) =>
          normalizeText(alias) === normalized
      )
    ) || [city]
  );
};

const matchesCity = (text, aliases) =>
  aliases.some(
    (alias) => containsPhrase(text, alias)
  );

// ========================================
// URL HELPERS
// ========================================

const getHostname = (website) => {
  try {
    const url = new URL(website);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    return url.hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return null;
  }
};

const isBlockedWebsite = (website) => {
  const domain = getHostname(website);

  if (!domain) return true;

  return BLOCKED_DOMAINS.some(
    (item) =>
      domain === item ||
      domain.endsWith("." + item)
  );
};

const isArticlePage = (website) => {
  try {
    const url = new URL(website);

    const path = decodeURIComponent(
      url.pathname
    );

    return (
      BLOCKED_PATH_PATTERN.test(path) ||
      /(?:^|\/)(?:find-an-accountant|business-report-details|charity-search)(?:\/|$)/i.test(path) ||
      /(?:^|\/)charities\/\d+(?:\/|$)/i.test(path) ||
      /(?:^|\/)(?:company|companies|business|businesses|listing|listings|profile|profiles)\/\d+(?:\/|$)/i.test(
        path
      ) ||
      /^\/\d+\/[^/]+/i.test(path)
    );
  } catch {
    return true;
  }
};

const sameWebsite = (first, second) => {
  const firstHost = getHostname(first);
  const secondHost = getHostname(second);

  return Boolean(
    firstHost &&
    secondHost &&
    firstHost === secondHost
  );
};

const getEvidenceUrl = (source) => {
  if (typeof source === "string") {
    return getHostname(source)
      ? source
      : null;
  }

  if (!source || typeof source !== "object") {
    return null;
  }

  for (const value of [
    source.pageUrl,
    source.url,
    source.sourceUrl,
    source.evidenceUrl,
  ]) {
    if (
      typeof value === "string" &&
      getHostname(value)
    ) {
      return value;
    }
  }

  return null;
};

const isAllowedEvidenceUrl = (
  evidenceUrl,
  website
) =>
  Boolean(
    evidenceUrl &&
    sameWebsite(evidenceUrl, website) &&
    !isBlockedWebsite(evidenceUrl) &&
    !isArticlePage(evidenceUrl)
  );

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

// ========================================
// BUSINESS NAME FORMATTING
// ========================================

const cleanBusinessName = (value) => {
  let name = String(value || "")
    .normalize("NFKC")
    .replace(/^Home\s*[-–—|:]\s*/i, "")
    .replace(/\s*[-–—|:]\s*Home$/i, "")
    .replace(
      /\s*[-–—|:]\s*Official Website$/i,
      ""
    )
    .replace(
      /^(contact us|contact|about us|about)\s*[-–—|:]\s*/i,
      ""
    )
    .replace(
      /\s*[-–—|:]\s*(contact us|contact|about us|about)$/i,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();

  const parts = name
    .split(/\s+\|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const promotionalPattern =
    /^(best|top|leading|luxury properties|welcome to|official website)\b/i;

  if (parts.length === 2) {
    if (
      promotionalPattern.test(parts[0]) &&
      !promotionalPattern.test(parts[1])
    ) {
      name = parts[1];
    } else if (
      promotionalPattern.test(parts[1]) &&
      !promotionalPattern.test(parts[0])
    ) {
      name = parts[0];
    }
  }

  name = name.replace(
    /\s*[-–—|]\s*contact number,?\s*email address.*$/i,
    ""
  );

  return name.trim().slice(0, 500);
};

const getBusinessNameKey = (business) => {
  const name = normalizeText(
    cleanBusinessName(business?.name)
  )
    .replace(
      /\b(limited|ltd|llc|wll|inc|corporation|corp|pvt)\b/g,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();

  if (!name || name.length < 5) {
    return null;
  }

  return [
    normalizeText(business.country),
    normalizeText(business.city),
    name,
  ].join("|");
};

// ========================================
// DISCOVERY VALIDATION
// ========================================

const validateCandidate = (business) => {
  if (!business?.name || !business?.website) {
    return {
      valid: false,
      reason: "Business name or website unavailable.",
    };
  }

  if (!getHostname(business.website)) {
    return {
      valid: false,
      reason: "Invalid business website.",
    };
  }

  if (isBlockedWebsite(business.website)) {
    return {
      valid: false,
      reason: "Directory or listing portal rejected.",
    };
  }

  if (isArticlePage(business.website)) {
    return {
      valid: false,
      reason: "Article or listing page rejected.",
    };
  }

  const titles = [
    business.name,
    business.discoveryTitle,
  ].filter(Boolean);

  if (
    titles.some((title) =>
      BLOCKED_TITLE_PATTERNS.some(
        (pattern) => pattern.test(title)
      )
    )
  ) {
    return {
      valid: false,
      reason: "Directory or article title rejected.",
    };
  }

  return { valid: true };
};

// ========================================
// ADDRESS RECORDS
// ========================================

const getAddressText = (item) => {
  if (typeof item === "string") {
    return item.trim();
  }

  if (!item || typeof item !== "object") {
    return "";
  }

  const directAddress =
    typeof item.address === "string"
      ? item.address
      : typeof item.value === "string"
        ? item.value
        : "";

  const parts = [
    directAddress,
    item.streetAddress,
    item.addressLocality,
    item.addressRegion,
    item.addressCountry,
  ].filter(
    (value) =>
      typeof value === "string" &&
      value.trim()
  );

  return [...new Set(parts)]
    .join(", ")
    .trim();
};

const getPublishedAddressRecords = (
  inspection = {}
) => {
  const records = [];

  if (Array.isArray(inspection.businessAddresses)) {
    for (const item of inspection.businessAddresses) {
      const text = getAddressText(item);

      if (!text) continue;

      records.push({
        text,

        locality:
          typeof item?.addressLocality === "string"
            ? item.addressLocality
            : null,

        country:
          typeof item?.addressCountry === "string"
            ? item.addressCountry
            : null,

        sourceUrl:
          getEvidenceUrl(item) ||
          getEvidenceUrl(inspection.addressSource) ||
          inspection.url ||
          null,

        original: item,
      });
    }
  }

  if (
    typeof inspection.address === "string" &&
    inspection.address.trim()
  ) {
    const text = inspection.address.trim();

    if (
      !records.some(
        (record) =>
          normalizeText(record.text) ===
          normalizeText(text)
      )
    ) {
      records.push({
        text,
        locality: null,
        country: null,

        sourceUrl:
          getEvidenceUrl(inspection.addressSource) ||
          inspection.url ||
          null,

        original: text,
      });
    }
  }

  return records;
};

// ========================================
// POSTAL ADDRESS VALIDATION
// ========================================

const removePostalReferences = (address) =>
  String(address || "")
    .replace(
      /\b(?:p\.?\s*o\.?\s*box|post office box|postal box)\s*[:#-]?\s*\d+[^,;]*/gi,
      ""
    )
    .replace(
      /صندوق\s+بريد\s*[:#-]?\s*\d+[^,;]*/gu,
      ""
    )
    .trim();

const isPostalOnlyAddress = (address) => {
  const text = String(address || "");

  const hasPostalBox =
    /\b(?:p\.?\s*o\.?\s*box|post office box|postal box)\b/i.test(
      text
    ) ||
    /صندوق\s+بريد/u.test(text);

  const hasPhysicalMarker =
    /\b(?:building|bldg|street|road|avenue|office|flat|floor|suite|block|tower|plot|unit)\b/i.test(
      text
    ) ||
    /شارع|مبنى|طابق|مكتب/u.test(text);

  return hasPostalBox && !hasPhysicalMarker;
};

// ========================================
// LOCATION VALIDATION
// ========================================

const validateLocation = (
  business,
  inspection = {}
) => {
  const aliases = getCityAliases(business.city);

  const expectedCountry = getCountryCode(
    business.country
  );

  const records = getPublishedAddressRecords(
    inspection
  );

  const otherCities = CITY_ALIAS_GROUPS.filter(
    (group) =>
      !group.some((alias) =>
        aliases.some(
          (selected) =>
            normalizeText(alias) ===
            normalizeText(selected)
        )
      )
  );

  const matchingRecords = [];
  const conflictingRecords = [];
  const postalRecords = [];

  for (const record of records) {
    const actualCountry = getCountryCode(
      record.country
    );

    const physicalText =
      removePostalReferences(record.text);

    const structuredCountryMismatch =
      expectedCountry &&
      actualCountry &&
      expectedCountry !== actualCountry;

    const structuredCityMismatch =
      record.locality &&
      !matchesCity(record.locality, aliases);

    const knownOtherCity = otherCities.some(
      (group) =>
        matchesCity(physicalText, group)
    );

    const cityMatch =
      matchesCity(physicalText, aliases) ||
      Boolean(
        record.locality &&
        matchesCity(record.locality, aliases)
      );

    if (
      structuredCountryMismatch ||
      structuredCityMismatch ||
      knownOtherCity
    ) {
      conflictingRecords.push(record);
      continue;
    }

    if (isPostalOnlyAddress(record.text)) {
      postalRecords.push(record);
      continue;
    }

    if (cityMatch) {
      matchingRecords.push(record);
    }
  }

  // Accept a matching branch only when its own
  // address does not contain conflicting evidence.
  if (matchingRecords.length > 0) {
    const selected = matchingRecords[0];

    return {
      status: "city_evidence_found",

      address: selected.text,

      evidenceType: "published_address",
      evidenceText: selected.text,

      evidenceUrl:
        selected.sourceUrl ||
        inspection.url ||
        business.website,

      matchingRecords,
      conflictingRecords,

      reason: null,
    };
  }

  if (conflictingRecords.length > 0) {
    const selected = conflictingRecords[0];

    return {
      status: "city_mismatch",

      address: null,

      evidenceType: "conflicting_address",
      evidenceText: selected.text,

      evidenceUrl:
        selected.sourceUrl ||
        inspection.url ||
        business.website,

      matchingRecords: [],
      conflictingRecords,

      reason:
        "Published address contains a conflicting city or country.",
    };
  }

  const inspectedTitle = String(
    inspection.title || ""
  ).trim();

  if (
    inspectedTitle &&
    matchesCity(inspectedTitle, aliases)
  ) {
    return {
      status: "city_title_match",

      address: null,

      evidenceType: "website_title",

      evidenceText: inspectedTitle.slice(
        0,
        500
      ),

      evidenceUrl:
        inspection.url || business.website,

      matchingRecords: [],
      conflictingRecords: [],

      reason:
        "City mentioned in website title. Physical address is not confirmed.",
    };
  }

  if (postalRecords.length > 0) {
    return {
      status: "city_unconfirmed",

      address: null,

      evidenceType: "postal_address",

      evidenceText:
        postalRecords[0].text,

      evidenceUrl:
        postalRecords[0].sourceUrl ||
        inspection.url ||
        business.website,

      matchingRecords: [],
      conflictingRecords: [],

      reason:
        "Postal address does not confirm the physical business location.",
    };
  }

  const searchEvidence = [
    business.discoveryTitle,
    business.description,
    business.name,
  ].find(
    (value) =>
      value &&
      matchesCity(value, aliases)
  );

  return {
    status: "city_unconfirmed",

    address: null,

    evidenceType: searchEvidence
      ? "search_result"
      : "none",

    evidenceText: searchEvidence
      ? String(searchEvidence).slice(0, 500)
      : null,

    evidenceUrl: searchEvidence
      ? business.sourceUrl || business.website
      : null,

    matchingRecords: [],
    conflictingRecords: [],

    reason:
      "Physical business location could not be confirmed.",
  };
};

// ========================================
// PHONE NUMBER VALIDATION
// ========================================

const normalizeBusinessPhone = (
  value,
  country
) => {
  try {
    const raw = String(value || "")
      .trim()
      .replace(/^00/, "+");

    if (!raw) return null;

    const countryCode = getCountryCode(
      country
    );

    const phone = parsePhoneNumberFromString(
      raw,
      countryCode || undefined
    );

    if (!phone || !phone.isValid()) {
      return null;
    }

    // Reject a conflicting known country code.
    if (
      countryCode &&
      phone.country &&
      phone.country !== countryCode
    ) {
      return null;
    }

    return phone.number;
  } catch {
    return null;
  }
};

const getPublishedPhones = (
  business,
  inspection,
  website
) => {
  const phones = new Map();

  const addPhone = (
    value,
    source,
    original = {}
  ) => {
    const number = normalizeBusinessPhone(
      value,
      business.country
    );

    const evidenceUrl = getEvidenceUrl(source);

    if (
      !number ||
      !isAllowedEvidenceUrl(
        evidenceUrl,
        website
      )
    ) {
      return;
    }

    if (!phones.has(number)) {
      phones.set(number, {
        ...original,
        number,
        phone: number,
        value: number,
        pageUrl: evidenceUrl,
        verified: false,
      });
    }
  };

  if (Array.isArray(inspection.businessPhones)) {
    for (const item of inspection.businessPhones) {
      if (typeof item === "string") {
        addPhone(
          item,
          inspection.phoneSource
        );

        continue;
      }

      if (!item || typeof item !== "object") {
        continue;
      }

      addPhone(
        item.number ||
          item.phone ||
          item.value,

        getEvidenceUrl(item) ||
          inspection.phoneSource,

        item
      );
    }
  }

  if (inspection.phone) {
    addPhone(
      inspection.phone,
      inspection.phoneSource
    );
  }

  return [...phones.values()];
};

// ========================================
// WHATSAPP EVIDENCE VALIDATION
// ========================================

const getPublishedWhatsAppContacts = (
  business,
  inspection,
  website
) => {
  const contacts = new Map();

  const addContact = (item) => {
    if (!item || typeof item !== "object") {
      return;
    }

    const market = getCountryCode(business.country);
    const publishedInternational = ["US", "GB"].includes(market) &&
      ["published_link", "published_text"].includes(item.source) &&
      /^\+[1-9]\d{7,14}$/.test(String(item.number || ""));
    const number = normalizeBusinessPhone(
      item.number,
      publishedInternational ? "" : business.country
    );

    const pageUrl = getEvidenceUrl(item);

    if (
      !number ||
      !isAllowedEvidenceUrl(
        pageUrl,
        website
      )
    ) {
      return;
    }

    if (contacts.has(number)) {
      return;
    }

    contacts.set(number, {
      ...item,

      number,

      link:
        `https://wa.me/${number.replace(/\D/g, "")}`,

      pageUrl,

      verified: false,
    });
  };

  if (Array.isArray(inspection.whatsappContacts)) {
    for (const item of inspection.whatsappContacts) {
      addContact(item);
    }
  }

  // Preserve primary WhatsApp only if it has
  // a valid published source page.
  if (inspection.whatsappNumber) {
    addContact({
      number: inspection.whatsappNumber,

      pageUrl:
        inspection.whatsappEvidenceUrl ||
        getEvidenceUrl(
          inspection.whatsappSource
        ),

      source:
        inspection.whatsappSource || null,
    });
  }

  return [...contacts.values()];
};

// ========================================
// DEFAULT BUSINESS RESULT
// ========================================

const defaultResult = (
  business,
  status = "Pending"
) => ({
  ...business,

  phone: "",
  address: "",

  latitude: null,
  longitude: null,

  email: "",
  emailSource: null,
  businessEmails: [],
  chatbotEvidenceUrl: null,
  businessPhones: [],
  businessAddresses: [],
  businessLocations: [],

  phoneSource: null,
  addressSource: null,
  locationSource: null,

  identityVerified: false,
  locationVerified: false,
  contactVerified: false,

  businessValidationStatus: "unconfirmed",
  businessValidationReason: null,

  locationEvidenceStatus: "city_unconfirmed",
  locationEvidenceType: "none",
  locationEvidenceText: null,
  locationEvidenceUrl: null,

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

const rejectedResult = (
  business,
  reason
) => ({
  ...defaultResult(business, "Skipped"),

  businessValidationStatus: "rejected",
  businessValidationReason: reason,

  inspectionError: reason,
  inspectedAt: new Date().toISOString(),
});

// ========================================
// INSPECT INDIVIDUAL BUSINESS
// ========================================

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

    const candidateValidation =
      validateCandidate(business);

    if (!candidateValidation.valid) {
      return rejectedResult(
        business,
        candidateValidation.reason
      );
    }

    console.log(
      "[Free Lead Inspection] Inspecting:",
      business.name
    );

    const inspection = await inspectWebsite(
      business.website, undefined, getCountryCode(business.country)
    );

    if (
      !inspection ||
      inspection.success === false
    ) {
      return {
        ...defaultResult(business, "Failed"),

        inspectionError:
          inspection?.message ||
          inspection?.error ||
          "Website inspection failed.",
      };
    }

    const finalWebsite =
      inspection.url || business.website;
    console.log("[WhatsApp Inspection]", {
      website: finalWebsite,
      country: business.country,
      publishedContacts: inspection.whatsappContacts?.length || 0,
      pages: inspection.pagesInspected?.length || 0,
      complete: inspection.inspectionComplete === true,
    });

    // Revalidate the final website after redirects.
    const finalValidation = validateCandidate({
      ...business,

      website: finalWebsite,

      name:
        inspection.title || business.name,
    });

    if (!finalValidation.valid) {
      return rejectedResult(
        business,
        finalValidation.reason
      );
    }

    const locationValidation = validateLocation(
      business,
      inspection
    );

    if (
      locationValidation.status ===
      "city_mismatch"
    ) {
      return {
        ...rejectedResult(
          business,
          locationValidation.reason
        ),

        locationEvidenceStatus:
          "city_mismatch",

        locationEvidenceType:
          locationValidation.evidenceType,

        locationEvidenceText:
          locationValidation.evidenceText,

        locationEvidenceUrl:
          locationValidation.evidenceUrl,
      };
    }

    const addressEvidenceFound =
      locationValidation.status ===
      "city_evidence_found";

    const titleEvidenceFound =
      locationValidation.status ===
      "city_title_match";

    // Web results must have website-level
    // location evidence.
    if (
      business.source === "Web Search" &&
      !addressEvidenceFound &&
      !titleEvidenceFound
    ) {
      return {
        ...rejectedResult(
          business,
          locationValidation.reason
        ),

        locationEvidenceStatus:
          locationValidation.status,

        locationEvidenceType:
          locationValidation.evidenceType,

        locationEvidenceText:
          locationValidation.evidenceText,

        locationEvidenceUrl:
          locationValidation.evidenceUrl,
      };
    }

    const businessPhones = getPublishedPhones(
      business,
      inspection,
      finalWebsite
    );

    const primaryPhone =
      businessPhones[0] || null;

    const businessEmails = (Array.isArray(inspection.businessEmails) ? inspection.businessEmails : [])
      .filter(item => item && typeof item.email === "string" && isAllowedEvidenceUrl(item.pageUrl, finalWebsite))
      .map(item => ({ email: item.email, pageUrl: item.pageUrl, verified: false }));

    const whatsappContacts =
      getPublishedWhatsAppContacts(
        business,
        inspection,
        finalWebsite
      );

    console.log("[WhatsApp Validated]", {
      website: finalWebsite,
      retained: whatsappContacts.length,
    });
    const primaryWhatsApp =
      whatsappContacts[0] || null;

    const whatsappNumber =
      primaryWhatsApp?.number || null;

    const businessAddresses =
      locationValidation.matchingRecords.map(
        (record) => ({
          ...(typeof record.original === "object"
            ? record.original
            : {}),

          address: record.text,
          value: record.text,
          pageUrl: record.sourceUrl,

          verified: false,
        })
      );

    // Avoid attaching coordinates to an
    // unconfirmed or ambiguous branch.
    const allowCoordinates =
      addressEvidenceFound &&
      locationValidation.matchingRecords.length === 1 &&
      locationValidation.conflictingRecords.length === 0 &&
      Array.isArray(inspection.businessLocations) &&
      inspection.businessLocations.length === 1;

    const hasCoordinates =
      allowCoordinates &&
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

    const latitude = hasCoordinates
      ? Number(inspection.latitude)
      : null;

    const longitude = hasCoordinates
      ? Number(inspection.longitude)
      : null;

    const originalWhatsAppDetected = Boolean(
      inspection.whatsappNumber ||
      inspection.whatsappFound === true ||
      (
        Array.isArray(
          inspection.whatsappContacts
        ) &&
        inspection.whatsappContacts.length > 0
      )
    );

    const whatsappFound = whatsappNumber
      ? true
      : originalWhatsAppDetected
        ? null
        : inspection.inspectionComplete === true
          ? false
          : null;

    // Recalculate the score using retained evidence.
    // Website = 20, published WhatsApp = 40.
    const canScore =
      addressEvidenceFound ||
      business.source !== "Web Search";

    const leadScore = canScore
      ? 20 + (whatsappNumber ? 40 : 0)
      : null;

    const leadCategory =
      leadScore === null
        ? null
        : leadScore >= 60
          ? "Warm"
          : "Cold";

    const primaryMatchesOriginal =
      Boolean(
        whatsappNumber &&
        normalizeBusinessPhone(
          inspection.whatsappNumber,
          business.country
        ) === whatsappNumber
      );

    const result = {
      ...defaultResult(business),

      name: cleanBusinessName(
        business.name
      ),

      website: finalWebsite,

      phone: primaryPhone?.number || "",
      email: businessEmails[0]?.email || "",
      emailSource: businessEmails[0]?.pageUrl || null,
      businessEmails,
      chatbotEvidenceUrl: inspection.chatbotEvidenceUrl && isAllowedEvidenceUrl(inspection.chatbotEvidenceUrl, finalWebsite) ? inspection.chatbotEvidenceUrl : null,

      address:
        locationValidation.address || "",

      latitude,
      longitude,

      businessPhones,
      businessAddresses,

      businessLocations: hasCoordinates
        ? inspection.businessLocations
        : [],

      phoneSource:
        primaryPhone?.pageUrl || null,

      addressSource:
        addressEvidenceFound
          ? locationValidation.evidenceUrl
          : null,

      locationSource: hasCoordinates
        ? inspection.locationSource || null
        : null,

      identityVerified: false,
      locationVerified: false,
      contactVerified: false,

      businessValidationStatus:
        addressEvidenceFound
          ? "city_evidence_found"
          : titleEvidenceFound
            ? "city_title_match"
            : "unconfirmed",

      businessValidationReason:
        locationValidation.reason,

      locationEvidenceStatus:
        locationValidation.status,

      locationEvidenceType:
        locationValidation.evidenceType,

      locationEvidenceText:
        locationValidation.evidenceText,

      locationEvidenceUrl:
        locationValidation.evidenceUrl,

      // WhatsApp evidence
      whatsappFound,
      whatsappNumber,

      whatsappLink:
        primaryWhatsApp?.link || null,

      whatsappSource:
        primaryWhatsApp?.source || null,

      whatsappEvidenceUrl:
        primaryWhatsApp?.pageUrl || null,

      whatsappContacts,

      whatsappVerified: false,

      whatsappType:
        primaryMatchesOriginal
          ? inspection.whatsappType || "unknown"
          : "unknown",

      whatsappTypeVerified: false,

      whatsappOperationClaim:
        primaryMatchesOriginal
          ? inspection.whatsappOperationClaim ||
            "unknown"
          : "unknown",

      whatsappClaimExcerpt:
        primaryMatchesOriginal
          ? inspection.whatsappClaimExcerpt || null
          : null,

      // Chatbot evidence
      chatbotFound:
        inspection.chatbotFound === true
          ? true
          : null,

      chatbotName:
        inspection.chatbotFound === true
          ? inspection.chatbotName || null
          : null,

      chatWidgetStatus:
        inspection.chatWidgetStatus ||
        "unknown",

      chatWidgets:
        inspection.chatWidgets || [],

      leadScore,
      leadCategory,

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

        location:
          result.locationEvidenceStatus,

        evidenceType:
          result.locationEvidenceType,

        phoneFound:
          Boolean(result.phone),

        addressFound:
          Boolean(result.address),

        whatsappFound:
          result.whatsappFound,

        chatbotFound:
          result.chatbotFound,

        status:
          result.inspectionStatus,
      }
    );

    return result;
  } catch (error) {
    console.error(
      "[Free Lead Inspection Error]",
      business?.name,
      error.message
    );

    return {
      ...defaultResult(business, "Failed"),

      inspectionError:
        error.message,
    };
  }
};

// ========================================
// EXTRACT DISCOVERED BUSINESSES
// ========================================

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

// ========================================
// REMOVE INVALID AND DUPLICATE BUSINESSES
// ========================================

const deduplicateBusinesses = (
  businesses = []
) => {
  const seenDomains = new Set();
  const seenNames = new Set();
  const seenWikidataIds = new Set();

  return businesses.filter((business) => {
    if (
      !business ||
      !business.name ||
      !validateCandidate(business).valid
    ) {
      return false;
    }

    const domain = getHostname(
      business.website
    );

    const nameKey = getBusinessNameKey(
      business
    );

    const wikidataId =
      business.wikidataId || null;

    if (
      (domain && seenDomains.has(domain)) ||
      (nameKey && seenNames.has(nameKey)) ||
      (
        wikidataId &&
        seenWikidataIds.has(wikidataId)
      )
    ) {
      return false;
    }

    if (domain) {
      seenDomains.add(domain);
    }

    if (nameKey) {
      seenNames.add(nameKey);
    }

    if (wikidataId) {
      seenWikidataIds.add(wikidataId);
    }

    return true;
  });
};

// ========================================
// AUTOMATIC DISCOVERY AND INSPECTION
// ========================================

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

  console.log("[Free Lead Search] Started:", {
    country,
    city,
    niche,
    limit: safeLimit,
  });

  const responses = await Promise.allSettled([
    searchFreeBusinesses(filters),
    discoverWikidataBusinesses(filters),
    discoverWebBusinesses(filters),
  ]);

  const results = responses.map(
    (response) =>
      response.status === "fulfilled"
        ? extractBusinesses(response.value)
        : []
  );

  const localBusinesses = results[0];
  const onlineBusinesses = results[1];
  const webBusinesses = results[2];

  const discoveryFailed = responses.some(
    (response) =>
      response.status === "rejected" ||
      response.value?.success === false
  );

  const businesses = deduplicateBusinesses([
    ...localBusinesses,
    ...webBusinesses,
    ...onlineBusinesses,
  ]).slice(0, safeLimit);

  if (
    businesses.length === 0 &&
    discoveryFailed
  ) {
    return {
      success: false,

      message:
        "Business discovery is temporarily unavailable.",

      total: 0,
      leads: [],
    };
  }

  const inspected = [];

  for (
    let index = 0;
    index < businesses.length;
    index += CONCURRENCY
  ) {
    const batch = businesses.slice(
      index,
      index + CONCURRENCY
    );

    const inspectedBatch =
      await Promise.all(
        batch.map(inspectBusiness)
      );

    inspected.push(...inspectedBatch);
  }

  const leads = deduplicateBusinesses(
    inspected.filter(
      (lead) =>
        lead.businessValidationStatus !==
          "rejected" &&
        ["Completed", "Partial"].includes(
          lead.inspectionStatus
        )
    )
  );

  const qualifiedLeads = leads.filter(
    (lead) =>
      lead.locationEvidenceStatus ===
      "city_evidence_found"
  );

  const titleMatchedLeads = leads.filter(
    (lead) =>
      lead.locationEvidenceStatus ===
      "city_title_match"
  );

  const unconfirmedLeads = leads.filter(
    (lead) =>
      lead.locationEvidenceStatus ===
      "city_unconfirmed"
  );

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

    webBusinesses:
      webBusinesses.length,

    inspectedBusinesses:
      inspected.length,

    qualifiedBusinesses:
      qualifiedLeads.length,

    titleMatchedBusinesses:
      titleMatchedLeads.length,

    unconfirmedBusinesses:
      unconfirmedLeads.length,

    rejectedBusinesses:
      inspected.filter(
        (lead) =>
          lead.businessValidationStatus ===
          "rejected"
      ).length,

    phoneLeads:
      qualifiedLeads.filter(
        (lead) => Boolean(lead.phone)
      ).length,

    addressLeads:
      qualifiedLeads.filter(
        (lead) => Boolean(lead.address)
      ).length,

    locationLeads:
      qualifiedLeads.filter(
        (lead) =>
          lead.latitude !== null &&
          lead.longitude !== null
      ).length,

    whatsappLeads:
      qualifiedLeads.filter(
        (lead) =>
          lead.whatsappFound === true
      ).length,

    publishedWhatsAppLeads:
      leads.filter(
        (lead) =>
          lead.whatsappFound === true
      ).length,

    titleMatchedWhatsAppLeads:
      titleMatchedLeads.filter(
        (lead) =>
          lead.whatsappFound === true
      ).length,

    chatbotLeads:
      qualifiedLeads.filter(
        (lead) =>
          lead.chatbotFound === true
      ).length,

    completed:
      inspected.filter(
        (lead) =>
          lead.inspectionStatus === "Completed"
      ).length,

    partial:
      inspected.filter(
        (lead) =>
          lead.inspectionStatus === "Partial"
      ).length,

    failed:
      inspected.filter(
        (lead) =>
          lead.inspectionStatus === "Failed"
      ).length,

    skipped:
      inspected.filter(
        (lead) =>
          lead.inspectionStatus === "Skipped"
      ).length,

    discoveryPartial:
      responses.some(
        (response) =>
          response.status === "rejected" ||
          response.value?.success === false ||
          response.value?.partial === true
      ),

    duration:
      Date.now() - startedAt,

    leads,
  };

  console.log("[Free Lead Search] Finished:", {
    total: response.total,

    qualified:
      response.qualifiedBusinesses,

    titleMatched:
      response.titleMatchedBusinesses,

    unconfirmed:
      response.unconfirmedBusinesses,

    rejected:
      response.rejectedBusinesses,

    whatsappLeads:
      response.whatsappLeads,

    publishedWhatsAppLeads:
      response.publishedWhatsAppLeads,

    chatbotLeads:
      response.chatbotLeads,

    failed:
      response.failed,
  });

  return response;
};

// ========================================
// EXPORTS
// ========================================

module.exports = {
  searchAndInspectFreeLeads,
  inspectBusiness,
  extractBusinesses,
  deduplicateBusinesses,
  validateCandidate,
  validateLocation,
};
