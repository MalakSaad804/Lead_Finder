const axios = require("axios");

// ========================================
// SEARCH CONFIGURATION
// ========================================

const MAX_LEADS = 50;
const MAX_SEARCH_RESULTS = 20;
const MAX_SEARCH_REQUESTS = 2;
const SEARCH_TIMEOUT = 30000;

// ========================================
// BLOCKED DOMAINS
// ========================================

const BLOCKED_DOMAINS = [

  "arounddeal.com",
  "emis.com",
  "myhospitalnow.com",
  "npino.com",
  "top4.online",
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "youtube.com",
  "wikipedia.org",
  "wikidata.org",
  "google.com",
  "tiktok.com",
  "twitter.com",
  "x.com",
  "pinterest.com",
  "reddit.com",
  "tripadvisor.com",
  "booking.com",
  "yelp.com",
  "yellowpages.com",
  "yellowpages.com.sa",
  "bayut.sa",
  "bayut.com",
  "propertyfinder.sa",
  "propertyfinder.ae",
  "propertyfinder.qa",
  "saudiayp.com",
  "saudidir.com",
  "goodfirms.co",
  "cosmopolitantdaily.com",
  "gludo.org",
  "bekarit.com",
  "clutch.co",
  "sortlist.com",
  "glassdoor.com",
  "indeed.com",
  "crunchbase.com",
  "zoominfo.com",
  "medium.com",
  "quora.com",
  "zillow.com",
  "realtor.com",
  "justdial.com",
  "indiamart.com",
  "alibaba.com",
  "dnb.com",
  "kompass.com",
  "dubizzle.qa",
  "dubizzle.com",
  "olx.com",
  "olx.com.pk",
  "arady.qa",
  "arabianlocal.com",
  "arabiantalks.com",
  "bahrainyellow.com",
  "bahrainbusiness.com",
  "bahrain-companies.com",
  "yell.com",
  "yellowpages.ae",
  "yellowpages.qa",
  "yellowpages.bh",
  "cybo.com",
  "bizmidlands.co.uk",
  "foursquare.com",
  "hotfrog.com",
  "brownbook.net",
  "businesslist.com.pk",
  "bahrainthisweek.com",
];

// ========================================
// BLOCKED TITLE PATTERNS
// ========================================

const BLOCKED_TITLE_PATTERNS = [
  /\btop\s+\d+\b/i,
  /\bbest\s+\d+\b/i,
  /\blist\s+of\b/i,
  /\bbusiness\s+directory\b/i,
  /\bsaudi\s+directory\b/i,
  /\byellow\s+pages\b/i,
  /\b(directory|directories)\b/i,
  /\b(rankings|comparison)\b/i,
  /\bpage\s+\d+\b/i,
  /\bcontact number,?\s*email address\b/i,
  /\bcompany listings?\b/i,
  /\b(investment|business|property)\s+guide\b/i,
  /\b\d{4}\s+guide\b/i,
  /\bjob\s+vacancies\b/i,
  /\bjobs\s+in\b/i,
  /\bproperties\s+for\s+sale\s+in\b/i,
  /\bapartments\s+for\s+sale\s+in\b/i,

  // Arabic directory and article patterns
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
  ["Al Khawr", "Al Khor", "Al Khour"],
  ["Doha", "Ad Dawhah"],
  [
    "Manama",
    "Al Manamah",
    "\u0627\u0644\u0645\u0646\u0627\u0645\u0629",
  ],
  ["Al Rayyan", "Ar Rayyan"],
  ["Al Wakrah", "Al Wakra"],
  ["Dammam", "Ad Dammam"],
  ["Al Khobar", "Khobar"],
  ["Riyadh", "Ar Riyadh"],
  ["Jeddah", "Jiddah"],
  ["Makkah", "Mecca"],
  ["Madinah", "Medina"],
  ["Jazan", "Jizan"],
  ["Taif", "Al Taif"],
  ["Karachi", "Karachi City"],
  ["Peshawar", "Peshawer"],
  ["Mumbai", "Bombay"],
  ["Bengaluru", "Bangalore"],
  ["Istanbul", "İstanbul"],
];

// ========================================
// NICHE SEARCH TERMS
// ========================================

const NICHE_TERMS = {
  "clinics": [
    "clinic",
    "medical center",
    "clinics",
    "medical centre",
    "dental clinic",
    "dental clinics",
    "health center",
    "health centre",
    "عيادة",
    "عيادات"
],
  "b2b agencies": [
    "digital marketing agency",
    "web development agency",
    "branding agency",
    "business consulting agency"
],
  "saas": [
    "SaaS",
    "software as a service",
    "cloud software",
    "B2B software"
],
  "real estate": [
    "real estate agency",
    "real estate company",
    "property management company",
    "real estate",
    "property development",
  ],

  "software house": [
    "software development company",
    "software house",
    "IT company",
  ],

  restaurant: [
    "restaurant",
    "restaurant official website",
  ],

  hospital: [
    "hospital",
    "medical center",
  ],

  "clothing store": [
    "clothing store",
    "fashion boutique",
  ],

  hotel: [
    "hotel",
    "hotel official website",
  ],

  "marketing agency": [
    "digital marketing agency",
    "marketing company",
  ],

  construction: [
    "construction company",
    "contracting company",
  ],

  "travel agency": [
    "travel agency",
    "travel company",
  ],

  pharmacy: [
    "pharmacy",
    "pharmacy official website",
  ],
};

// ========================================
// HELPER FUNCTIONS
// ========================================

function normalizeText(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeMatch(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(text, phrase) {
  const cleanText = normalizeMatch(text);
  const cleanPhrase = normalizeMatch(phrase);

  if (!cleanText || !cleanPhrase) {
    return false;
  }

  return ` ${cleanText} `.includes(
    ` ${cleanPhrase} `
  );
}

function getCityAliases(city) {
  const normalized = normalizeMatch(city);

  const group = CITY_ALIAS_GROUPS.find(
    (aliases) =>
      aliases.some(
        (alias) =>
          normalizeMatch(alias) === normalized
      )
  );

  return group || [city];
}

function getNicheTerms(niche) {
  return (
    NICHE_TERMS[normalizeMatch(niche)] ||
    [niche]
  );
}

function isBlockedDomain(domain) {
  return BLOCKED_DOMAINS.some(
    (item) =>
      domain === item ||
      domain.endsWith("." + item)
  );
}

function isBlockedTitle(title) {
  return BLOCKED_TITLE_PATTERNS.some(
    (pattern) => pattern.test(title)
  );
}

// ========================================
// URL VALIDATION
// ========================================

function getSafeUrl(value) {
  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    url.hash = "";
    url.search = "";

    return url;
  } catch {
    return null;
  }
}

function isBlockedPath(url) {
  try {
    const path = decodeURIComponent(url.pathname);

    return (
      BLOCKED_PATH_PATTERN.test(path) ||
      /(?:^|\/)(?:company|companies|business|businesses|listing|listings|profile|profiles)\/\d+(?:\/|$)/i.test(
        path
      ) ||
      /^\/\d+\/[^/]+/i.test(path)
    );
  } catch {
    return true;
  }
}

// ========================================
// BUSINESS NAME FORMATTING
// ========================================

function getBusinessName(title) {
  let name = normalizeText(title);

  name = name
    .replace(
      /^Home\s*[-\u2013\u2014|:]\s*/i,
      ""
    )
    .replace(
      /\s*[-\u2013\u2014|:]\s*Home$/i,
      ""
    )
    .replace(
      /\s*[-\u2013\u2014|:]\s*Official Website$/i,
      ""
    )
    .trim();

  const parts = name
    .split(/\s+\|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 2) {
    const promotionalPattern =
      /^(best|top|leading|luxury properties|welcome to|official website)\b/i;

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

  return name.slice(0, 500);
}

// ========================================
// SEARCH RESULT RELEVANCE
// ========================================

function getRelevance({
  title,
  description,
  cityAliases,
  nicheTerms,
  country,
  providerScore,
}) {
  const titleCityMatch = cityAliases.some(
    (alias) => containsPhrase(title, alias)
  );

  const descriptionCityMatch = cityAliases.some(
    (alias) => containsPhrase(description, alias)
  );

  const titleNicheMatch = nicheTerms.some(
    (term) => containsPhrase(title, term)
  );

  const descriptionNicheMatch = nicheTerms.some(
    (term) => containsPhrase(description, term)
  );

  const countryMatch =
    containsPhrase(title, country) ||
    containsPhrase(description, country);

  let score = 0;

  if (titleCityMatch) score += 40;
  if (descriptionCityMatch) score += 20;
  if (titleNicheMatch) score += 25;
  if (descriptionNicheMatch) score += 10;
  if (countryMatch) score += 5;

  const safeProviderScore = Math.max(
    0,
    Math.min(1, Number(providerScore) || 0)
  );

  score += safeProviderScore * 10;

  return {
    score,
    titleCityMatch,
    descriptionCityMatch,
    titleNicheMatch,
    descriptionNicheMatch,
    countryMatch,
  };
}

// ========================================
// BUILD SEARCH QUERIES
// ========================================

function buildSearchQueries({
  country,
  city,
  niche,
}) {
  const aliases = getCityAliases(city);
  const terms = getNicheTerms(niche);

  const primaryCity = aliases[0] || city;
  const primaryNiche = terms[0] || niche;
  const secondaryNiche = terms[1] || niche;

  return [
    `${primaryNiche} in ${primaryCity}, ${country} official website contact -directory -listing`,

    `${secondaryNiche} ${primaryCity} ${country} official business website contact WhatsApp -directory -listing`,
  ];
}

// ========================================
// TAVILY SEARCH REQUEST
// ========================================

async function searchTavily(query) {
  const response = await axios.post(
    "https://api.tavily.com/search",
    {
      query: query + " official business website contact address WhatsApp",

      search_depth: "basic",
      auto_parameters: false,

      max_results: MAX_SEARCH_RESULTS,

      exclude_domains: BLOCKED_DOMAINS,

      include_answer: false,
      include_raw_content: false,
    },
    {
      headers: {
        Authorization:
          `Bearer ${process.env.TAVILY_API_KEY}`,

        "Content-Type": "application/json",
      },

      timeout: SEARCH_TIMEOUT,
    }
  );

  return Array.isArray(response.data?.results)
    ? response.data.results
    : [];
}

// ========================================
// PROCESS SEARCH CANDIDATE
// ========================================

function createCandidate(
  result,
  {
    country,
    city,
    niche,
    cityAliases,
    nicheTerms,
  }
) {
  const url = getSafeUrl(result?.url);

  if (!url) {
    return null;
  }

  const domain = url.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const title = normalizeText(result.title);

  const description = normalizeText(
    result.content
  );

  // Reject directories and irrelevant pages
  if (
    !title ||
    isBlockedDomain(domain) ||
    isBlockedTitle(title) ||
    isBlockedPath(url)
  ) {
    return null;
  }

  const name = getBusinessName(title);

  if (!name) {
    return null;
  }

  const relevance = getRelevance({
    title,
    description,
    cityAliases,
    nicheTerms,
    country,
    providerScore: result.score,
  });

  // Require city and niche relevance
  if (
    !(
      relevance.titleCityMatch ||
      relevance.descriptionCityMatch
    ) ||
    !(
      relevance.titleNicheMatch ||
      relevance.descriptionNicheMatch
    )
  ) {
    return null;
  }

  // Prefer home, contact and about pages
  const pathDepth = url.pathname
    .split("/")
    .filter(Boolean).length;

  const pageBonus =
    pathDepth === 0
      ? 12
      : /^\/(?:contact(?:-us)?|about(?:-us)?)\/?$/i.test(
          url.pathname
        )
      ? 8
      : 0;

  return {
    domain,

    name,
    country,
    city,
    niche,

    website: url.href,

    source: "Web Search",
    sourceUrl: url.href,

    // Preserve original search evidence
    discoveryTitle: title.slice(0, 500),

    description: description.slice(0, 2000),

    discoveryRelevanceScore:
      relevance.score + pageBonus,

    discoveryCityEvidence: {
      titleMatch: relevance.titleCityMatch,

      descriptionMatch:
        relevance.descriptionCityMatch,

      matchedAliases: cityAliases.filter(
        (alias) =>
          containsPhrase(title, alias) ||
          containsPhrase(description, alias)
      ),
    },

    discoveryNicheEvidence: {
      titleMatch: relevance.titleNicheMatch,

      descriptionMatch:
        relevance.descriptionNicheMatch,
    },

    identityVerified: false,
    locationVerified: false,
    contactVerified: false,

    phone: "",
    address: "",

    latitude: null,
    longitude: null,

    whatsappFound: null,
    whatsappNumber: null,
    whatsappVerified: false,

    chatbotFound: null,
    chatbotName: null,

    inspectionStatus: "Pending",
  };
}

// ========================================
// MAIN WEB BUSINESS DISCOVERY
// ========================================

async function discoverWebBusinesses({
  country,
  city,
  niche,
  limit = 10,
}) {
  // Check Tavily configuration
  if (
    process.env.TAVILY_SEARCH_ENABLED !== "true" ||
    !process.env.TAVILY_API_KEY
  ) {
    return {
      success: false,

      message: "Web search is not configured.",

      businesses: [],
    };
  }

  const cleanCountry = normalizeText(country);
  const cleanCity = normalizeText(city);
  const cleanNiche = normalizeText(niche);

  // Validate filters
  if (
    !cleanCountry ||
    !cleanCity ||
    !cleanNiche
  ) {
    return {
      success: false,

      message:
        "Country, city and niche are required.",

      businesses: [],
    };
  }

  const safeLimit = Math.min(
    MAX_LEADS,

    Math.max(
      1,
      Math.floor(Number(limit) || 10)
    )
  );

  const cityAliases = getCityAliases(cleanCity);

  const nicheTerms = [
    ...new Set([
      cleanNiche,
      ...getNicheTerms(cleanNiche),
    ]),
  ];

  const filters = {
    country: cleanCountry,
    city: cleanCity,
    niche: cleanNiche,
    cityAliases,
    nicheTerms,
  };

  const queries = buildSearchQueries(filters);

  const candidates = new Map();

  let requests = 0;
  let successfulRequests = 0;
  let received = 0;
  let rejected = 0;
  let lastError = null;

  // Maximum two basic search requests
  for (const query of queries.slice(
    0,
    MAX_SEARCH_REQUESTS
  )) {
    try {
      requests += 1;

      const results = await searchTavily(query);

      successfulRequests += 1;
      received += results.length;

      for (const result of results) {
        const candidate = createCandidate(
          result,
          filters
        );

        if (!candidate) {
          rejected += 1;
          continue;
        }

        const existing = candidates.get(
          candidate.domain
        );

        // Keep strongest candidate per domain
        if (
          !existing ||
          candidate.discoveryRelevanceScore >
            existing.discoveryRelevanceScore
        ) {
          candidates.set(
            candidate.domain,
            candidate
          );
        }
      }

      const strongCandidates = [
        ...candidates.values(),
      ].filter(
        (candidate) =>
          candidate.discoveryCityEvidence.titleMatch ||
          candidate.discoveryCityEvidence.descriptionMatch
      );

      // Avoid unnecessary API requests
      if (
        strongCandidates.length >= safeLimit
      ) {
        break;
      }
    } catch (error) {
      lastError = error;

      const status = error.response?.status;

      console.error(
        "[Web Search Error]",
        status || error.code || "UNKNOWN"
      );

      // Stop on authentication, quota or rate limits
      if (
        [400, 401, 403, 429, 432].includes(status)
      ) {
        break;
      }
    }
  }

  // Handle failed search requests
  if (successfulRequests === 0) {
    const status = lastError?.response?.status;

    return {
      success: false,

      message:
        status === 429 || status === 432
          ? "Web search quota or rate limit reached."
          : status === 401 || status === 403
          ? "Web search authentication failed."
          : "Web search temporarily unavailable.",

      businesses: [],
    };
  }

  // Rank candidates before applying limit
  const businesses = [...candidates.values()]
    .sort(
      (first, second) =>
        second.discoveryRelevanceScore -
        first.discoveryRelevanceScore
    )
    .slice(0, safeLimit)
    .map(({ domain, ...business }) => business);

  console.log("[Web Search Discovery]", {
    country: cleanCountry,
    city: cleanCity,
    niche: cleanNiche,

    requests,
    received,
    rejected,

    uniqueCandidates: candidates.size,

    accepted: businesses.length,
  });

  return {
    success: true,

    partial: Boolean(lastError),

    total: businesses.length,

    businesses,

    message: businesses.length
      ? "Business candidates discovered successfully."
      : "No suitable business websites found.",
  };
}

// ========================================
// EXPORTS
// ========================================

module.exports = {
  discoverWebBusinesses,
};