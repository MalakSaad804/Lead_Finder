const axios = require("axios");

// ========================================
// SEARCH CONFIGURATION
// ========================================

const MAX_LEADS = 50;
const MAX_SEARCH_RESULTS = 20;
const MAX_SEARCH_REQUESTS = 6;
const SEARCH_TIMEOUT = 30000;

// ========================================
// BLOCKED DOMAINS
// ========================================

const BLOCKED_DOMAINS = [
  "cylex-uk.co.uk",
  "find-open.co.uk",
  "findopen.co.uk",
  "register-of-charities.charitycommission.gov.uk",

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
  /\b(?:senior lecturer|job openings?|job vacancies|findopen|cylex local search|charity information for)\b/i,
  /\s[-\u2013\u2014]\s*job\s+/i,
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
  ["New York", "New York City", "NYC"],
  ["Al Khawr", "Al Khor", "Al Khour", "Ø§Ù„Ø®ÙˆØ±"],
  ["Doha", "Ad Dawhah", "Ø§Ù„Ø¯ÙˆØ­Ø©"],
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
  ["Peshawar", "Peshawer", "Ù¾Ø´Ø§ÙˆØ±"],
  ["Rawalpindi", "Ø±Ø§ÙˆÙ„Ù¾Ù†ÚˆÛŒ"],
  ["Islamabad", "Ø§Ø³Ù„Ø§Ù… Ø¢Ø¨Ø§Ø¯"],
  ["Lahore", "Ù„Ø§ÛÙˆØ±"],
  ["Mardan", "Ù…Ø±Ø¯Ø§Ù†"],
  ["Abha", "Ø£Ø¨Ù‡Ø§"],
  ["Al Muharraq", "Muharraq", "Ø§Ù„Ù…Ø­Ø±Ù‚"],
  ["Dubai", "Ø¯Ø¨ÙŠ"],
  ["Abu Dhabi", "Ø£Ø¨Ùˆ Ø¸Ø¨ÙŠ"],
  ["Mumbai", "Bombay"],
  ["Bengaluru", "Bangalore"],
  ["Istanbul", "Ä°stanbul"],
  ["Munich", "MÃ¼nchen"],
  ["Cologne", "KÃ¶ln"],
  ["Zurich", "ZÃ¼rich"],
  ["Geneva", "GenÃ¨ve"],
  ["Vienna", "Wien"],
  ["Prague", "Praha"],
  ["Rome", "Roma"],
  ["Florence", "Firenze"],
  ["Milan", "Milano"],
  ["Lisbon", "Lisboa"],
  ["Brussels", "Bruxelles", "Brussel"],
  ["Warsaw", "Warszawa"],
  ["Athens", "Î‘Î¸Î®Î½Î±"],
  ["Tokyo", "æ±äº¬"],
  ["Osaka", "å¤§é˜ª"],
  ["Seoul", "ì„œìš¸"],
  ["Beijing", "åŒ—äº¬"],
  ["Shanghai", "ä¸Šæµ·"],
  ["Bangkok", "à¸à¸£à¸¸à¸‡à¹€à¸—à¸žà¸¡à¸«à¸²à¸™à¸„à¸£"],
  ["Cairo", "Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©"],

];

// ========================================
// NICHE SEARCH TERMS
// ========================================

const NICHE_TERMS = {
  bank: ["bank", "banking", "bank branch", "commercial bank", "credit union", "retail banking"],
  "dental clinic": ["dental clinic", "dentist", "dental practice", "dentistry"],
  "medical center": ["medical center", "medical centre", "medical clinic"],
  "auto repair": ["auto repair", "car repair", "auto mechanic", "vehicle servicing", "motor services"],
  "fitness center": ["fitness center", "fitness centre", "gym", "health club"],
  "gym": ["gym", "fitness centre", "fitness center", "fitness studio"],
  "law firm": ["law firm", "lawyer", "solicitors", "attorneys", "legal services"],
  "accounting": ["accountants", "accounting firm", "accounting services", "bookkeeping", "tax accountants", "tax services", "accountancy practice", "chartered accountants", "accountancy services"],
  "beauty salon": ["beauty salon", "beauty parlour", "beauty studio"],
  "hair salon": ["hair salon", "hairdresser", "hair studio"],
  "veterinary clinic": ["veterinary clinic", "veterinary practice", "animal hospital", "veterinarian"],
  "car dealership": ["car dealership", "car dealer", "motor dealer"],
  "web development agency": ["web development agency", "web design agency", "web development company"],
  "bakery": ["bakery", "bakeries", "bake shop"],
  "education": ["education", "school", "training centre", "college"],
  "logistics": ["logistics company", "freight forwarding", "logistics services"],
  "plumber": ["plumber", "plumbing services", "plumbing company"],
  "electrician": ["electrician", "electrical contractor", "electrical services"],
  "hvac": ["HVAC", "air conditioning contractor", "heating and cooling"],

  "clinics": [
    "clinic",
    "medical center",
    "clinics",
    "medical centre",
    "dental clinic",
    "dental clinics",
    "health center",
    "health centre",
    "GP surgery",
    "medical practice",
    "health clinic",
    "doctor surgery",
    "Ø¹ÙŠØ§Ø¯Ø©",
    "Ø¹ÙŠØ§Ø¯Ø§Øª"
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
    "estate agent",
    "estate agents",
    "realtor",
    "property agency",
    "realty",
  ],

  "software house": [
    "software development",
    "software company",
    "software development company",
    "software house",
    "software companies",
    "software developers",
    "custom software",
    "software engineering",
    "application development",
    "software consultancy",
    "software consulting",
    "software agency",
    "IT company",
  ],

  restaurant: ["restaurant", "restaurants", "bistro"],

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
    "hotels",
    "resort",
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
    "pharmacies",
    "chemist",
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
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .replace(/[\u064B-\u065F\u0670]/gu, "")
    .replace(/[\u0623\u0625\u0622]/gu, "\u0627")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(text, phrase) {
  const cleanText = normalizeMatch(text);
  const cleanPhrase = normalizeMatch(phrase);

  if (!cleanText || !cleanPhrase) {
    return false;
  }

  if (/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(cleanPhrase)) {
    return cleanText.includes(cleanPhrase);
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

// Local-language equivalents improve discovery for common industries.
const LOCAL_NICHES = {
  de: { clinics: ["Arztpraxis", "Klinik"], "dental clinic": ["Zahnarzt", "Zahnarztpraxis"], "real estate": ["Immobilienmakler"], restaurant: ["Restaurant"], "software house": ["Softwareentwicklung"], hotel: ["Hotel"] },
  fr: { clinics: ["clinique", "cabinet mÃ©dical"], "dental clinic": ["dentiste", "cabinet dentaire"], "real estate": ["agence immobiliÃ¨re"], restaurant: ["restaurant"], "software house": ["dÃ©veloppement logiciel"], hotel: ["hÃ´tel"] },
  es: { clinics: ["clÃ­nica", "centro mÃ©dico"], "dental clinic": ["clÃ­nica dental", "dentista"], "real estate": ["inmobiliaria", "agencia inmobiliaria"], restaurant: ["restaurante"], "software house": ["desarrollo de software"], hotel: ["hotel"] },
  ar: { clinics: ["Ø¹ÙŠØ§Ø¯Ø©", "Ù…Ø±ÙƒØ² Ø·Ø¨ÙŠ"], "dental clinic": ["Ø¹ÙŠØ§Ø¯Ø© Ø£Ø³Ù†Ø§Ù†"], "real estate": ["Ø¹Ù‚Ø§Ø±Ø§Øª", "Ù…ÙƒØªØ¨ Ø¹Ù‚Ø§Ø±ÙŠ"], restaurant: ["Ù…Ø·Ø¹Ù…"], "software house": ["Ø´Ø±ÙƒØ© Ø¨Ø±Ù…Ø¬ÙŠØ§Øª"], hotel: ["ÙÙ†Ø¯Ù‚"] },
  pt: { clinics: ["clÃ­nica", "centro mÃ©dico"], "dental clinic": ["dentista", "clÃ­nica dentÃ¡ria"], "real estate": ["imobiliÃ¡ria"], restaurant: ["restaurante"], "software house": ["desenvolvimento de software"], hotel: ["hotel"] },
  ja: { clinics: ["ã‚¯ãƒªãƒ‹ãƒƒã‚¯", "è¨ºç™‚æ‰€"], "dental clinic": ["æ­¯ç§‘åŒ»é™¢"], "real estate": ["ä¸å‹•ç”£ä¼šç¤¾", "ä¸å‹•ç”£"], restaurant: ["ãƒ¬ã‚¹ãƒˆãƒ©ãƒ³"], "software house": ["ã‚½ãƒ•ãƒˆã‚¦ã‚§ã‚¢é–‹ç™º"], hotel: ["ãƒ›ãƒ†ãƒ«"] },
  zh: { clinics: ["è¯Šæ‰€", "è¨ºæ‰€"], "dental clinic": ["ç‰™ç§‘è¯Šæ‰€", "ç‰™ç§‘è¨ºæ‰€"], "real estate": ["æˆ¿åœ°äº§å…¬å¸", "æˆ¿åœ°ç”¢å…¬å¸"], restaurant: ["é¤åŽ…", "é¤å»³"], "software house": ["è½¯ä»¶å¼€å‘", "è»Ÿé«”é–‹ç™¼"], hotel: ["é…’åº—", "é£¯åº—"] },
  tr: { clinics: ["klinik", "tÄ±p merkezi"], "dental clinic": ["diÅŸ kliniÄŸi"], "real estate": ["emlak ofisi", "emlakÃ§Ä±"], restaurant: ["restoran"], "software house": ["yazÄ±lÄ±m ÅŸirketi"], hotel: ["otel"] },
};

const LANGUAGE_MARKETS = {
  de: ["Germany", "Austria", "Switzerland", "Liechtenstein"],
  fr: ["France", "Belgium", "Luxembourg", "Monaco", "Senegal", "CÃ´te dâ€™Ivoire"],
  es: ["Spain", "Mexico", "Argentina", "Chile", "Colombia", "Peru", "Ecuador", "Uruguay", "Paraguay", "Bolivia", "Costa Rica", "Panama", "Guatemala", "Honduras", "El Salvador", "Nicaragua", "Dominican Republic", "Venezuela"],
  ar: ["Saudi Arabia", "United Arab Emirates", "Qatar", "Bahrain", "Oman", "Kuwait", "Egypt", "Jordan", "Iraq", "Morocco", "Tunisia", "Algeria", "Lebanon"],
  pt: ["Brazil", "Portugal", "Angola", "Mozambique"],
  ja: ["Japan"], zh: ["China", "Taiwan", "Hong Kong", "Macao", "Macau"],
  tr: ["TÃ¼rkiye", "Turkey"],
};

function localNicheTerms(niche, country) {
  const lang = Object.keys(LANGUAGE_MARKETS).find(key =>
    LANGUAGE_MARKETS[key].some(name => normalizeMatch(name) === normalizeMatch(country))
  );
  const terms = lang && LOCAL_NICHES[lang];
  const key = normalizeMatch(niche);
  return terms && Object.prototype.hasOwnProperty.call(terms, key) ? terms[key] : [];
}

function getNicheTerms(niche) {
  const key = normalizeMatch(niche);
  // Avoid inherited object properties when the user enters a custom industry.
  return Object.prototype.hasOwnProperty.call(NICHE_TERMS, key)
    ? NICHE_TERMS[key]
    : [niche];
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

function buildSearchQueries({ country, city, niche, preferWhatsApp = false }) {
  const local = localNicheTerms(niche, country);
  const terms = getNicheTerms(niche);

  const a = terms[0] || niche;
  const b = local[0] || terms[1] || niche;
  const c = terms[2] || terms[1] || niche;
  const d = local[1] || terms[3] || c;

  const alt = getCityAliases(city).find(x =>
    normalizeMatch(x) !== normalizeMatch(city)
  ) || city;

  const region = normalizeMatch(country) === "united kingdom" ? "UK" :
    normalizeMatch(country) === "united states" ? "USA" : country;

  const location = city + ", " + country;
  const alternate = alt + ", " + region;

  const queries = preferWhatsApp ? [
    a + " " + location + " WhatsApp contact",
    b + " " + alternate + " contact website",
    c + " " + location + " WhatsApp message",
    d + " " + alternate + " chat via WhatsApp",
    a + " " + alternate + " appointment WhatsApp",
    b + " " + location + " business contact",
  ] : [
    a + " " + location,
    b + " " + alternate + " contact",
    c + " " + location + " website",
    d + " " + alternate + " business",
    a + " " + alternate + " contact us",
    b + " " + location + " services",
  ];

  return [...new Set(queries)];
}

// ========================================
// TAVILY SEARCH REQUEST
// ========================================

async function searchTavily(query, country) {
  const market = normalizeMatch(country);

  const aliases = {
    usa: "united states",
    us: "united states",
    uk: "united kingdom",
    gb: "united kingdom",
    uae: "united arab emirates",
    "united states of america": "united states",
    turkiye: "turkey"
  };

  const supported = new Set(
    ("united states|united kingdom|pakistan|india|afghanistan|australia|canada|ireland|germany|france|spain|italy|netherlands|belgium|switzerland|austria|portugal|poland|sweden|norway|denmark|finland|united arab emirates|saudi arabia|qatar|bahrain|kuwait|oman|egypt|jordan|turkey|malaysia|singapore|japan|china|taiwan|south korea|thailand|indonesia|philippines|vietnam|bangladesh|sri lanka|nepal|south africa|kenya|nigeria|brazil|mexico|argentina|chile|colombia|new zealand").split("|")
  );

  const boost = aliases[market] || market;
  const response = await axios.post(
    "https://api.tavily.com/search",
    {
      query,
      topic: "general",
      ...(supported.has(boost) ? { country: boost } : {}),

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
    preferWhatsApp = false,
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

  // Website-level location validation still applies.
  const cityHint =
    relevance.titleCityMatch ||
    relevance.descriptionCityMatch;

  if (!(relevance.titleNicheMatch ||
        relevance.descriptionNicheMatch)) return null;

  if (!cityHint &&
      !relevance.titleNicheMatch) return null;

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
      relevance.score + pageBonus + (cityHint ? 120 : 0) + (preferWhatsApp ? (/wa\.me|(?:api|web)\.whatsapp\.com\/send|(?:contact|message|chat|reach)\s+(?:us\s+)?(?:on|via|by)\s+whatsapp/i.test(title+" "+description) ? 100 : /\bwhats\s*app\b/i.test(title+" "+description) ? 35 : 0) : 0),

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
  preferWhatsApp = false,
  maxSearchRequests = 2,
  queryOffset = 0,
  excludedDomains = [],
}) {
  // Check Tavily configuration
  if (
    process.env.TAVILY_SEARCH_ENABLED !== "true" ||
    !process.env.TAVILY_API_KEY
  ) {
    return {
      success: false,

      message: "Web search is not configured.",
      requestsUsed: 0,
      webBlocked: true,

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
      ...localNicheTerms(cleanNiche, cleanCountry),
    ]),
  ];

  const filters = {
    country: cleanCountry,
    city: cleanCity,
    niche: cleanNiche,
    cityAliases,
    nicheTerms,
    preferWhatsApp,
  };

  const queries = buildSearchQueries(filters);

  const candidates = new Map();
  const excluded = new Set(excludedDomains);
  const offset = Math.max(0, Math.floor(Number(queryOffset) || 0));
  const count = Math.max(0, Math.min(MAX_SEARCH_REQUESTS, Math.floor(Number(maxSearchRequests) || 0)));

  if (!count || offset >= queries.length) {
    return { success: true, businesses: [], total: 0, requestsUsed: 0 };
  }

  let requests = 0;
  let successfulRequests = 0;
  let received = 0;
  let rejected = 0;
  let lastError = null;

  for (const query of queries.slice(offset, offset + count)) {
    try {
      requests += 1;

      const results = await searchTavily(query, cleanCountry);

      successfulRequests += 1;
      received += results.length;

      for (const result of results) {
        const candidate = createCandidate(
          result,
          filters
        );

        if (!candidate || excluded.has(candidate.domain)) {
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
        strongCandidates.length >= safeLimit && !preferWhatsApp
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

  const statusCode = lastError?.response?.status;
  const webBlocked = [400,401,403,429,432].includes(statusCode);

  // Handle failed search requests
  if (successfulRequests === 0) {
    const status = statusCode;

    return {
      success: false,
      requestsUsed: requests,
      webBlocked,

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

    preferWhatsApp,
    requests,
    received,
    rejected,

    uniqueCandidates: candidates.size,
    requiringWebsiteCityEvidence: businesses.filter(b=>!b.discoveryCityEvidence.titleMatch&&!b.discoveryCityEvidence.descriptionMatch).length,

    accepted: businesses.length,
  });

  return {
    success: true,

    partial: Boolean(lastError),
    requestsUsed: requests,
    webBlocked,
    warning: webBlocked ? "Web search unavailable or quota reached." : lastError ? "Some web requests failed." : "",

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

