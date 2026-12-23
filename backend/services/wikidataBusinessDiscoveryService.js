
const axios = require("axios");

const WIKIDATA_ENDPOINT =
  "https://query-next.wikidata.org/sparql";

const MAX_RESULTS = 200;

// Safely format SPARQL string values
const literal = (value) =>
  JSON.stringify(String(value || "").trim());

// Validate website URL
function validateWebsite(value) {
  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      url.search
    ) {
      return null;
    }

    url.hash = "";

    return url.href;
  } catch {
    return null;
  }
}

// Business niche mapping
const nicheMapping = {
  "real estate": "real estate",
  "software house": "software",
  "restaurant": "restaurant",
  "hospital": "hospital",
  "clothing store": "clothing",
  "hotel": "hotel",
  "education": "education",
  "construction": "construction",
  "marketing agency": "marketing",
  "travel agency": "travel",
  "pharmacy": "pharmacy",
  "bank": "banking",
};

// Automatic Business Discovery
async function discoverWikidataBusinesses({
  country,
  city,
  niche,
  limit = 10,
} = {}) {
  try {
    const cleanCountry = String(country || "").trim();
    const cleanCity = String(city || "").trim();
    const cleanNiche = String(niche || "").trim();

    if (!cleanCountry || !cleanCity || !cleanNiche) {
      throw new Error(
        "Country, city and niche are required."
      );
    }

    const safeLimit = Math.min(
      MAX_RESULTS,
      Math.max(1, Math.floor(Number(limit) || 10))
    );

    const industry =
      nicheMapping[cleanNiche.toLowerCase()] ||
      cleanNiche.toLowerCase();

    const cityAliases = {
      "abha": ["Abha", "\u0623\u0628\u0647\u0627", "\u0627\u0628\u0647\u0627"],
      "riyadh": ["Riyadh", "\u0627\u0644\u0631\u064a\u0627\u0636"],
      "makkah": ["Makkah", "Mecca"],
      "mecca": ["Mecca", "Makkah"],
      "madinah": ["Medina", "Madinah", "Al Madinah"],
      "medina": ["Medina", "Madinah", "Al Madinah"],
      "jeddah": ["Jeddah", "Jiddah"],
      "dammam": ["Dammam", "Ad Dammam"],
      "al khobar": ["Al Khobar", "Khobar"],
      "taif": ["Taif", "Ta'if", "Al Taif"],
      "mardan": ["Mardan"],
      "islamabad": ["Islamabad"],
      "rawalpindi": ["Rawalpindi"],
    };

    const cityNames =
      cityAliases[cleanCity.toLowerCase()] ||
      [cleanCity];

    const cityValues = cityNames
      .flatMap(name => ["en", "ar", "ur"].map(lang => `${literal(name)}@${lang}`))
      .join(" ");

    const query = `
      PREFIX wd: <http://www.wikidata.org/entity/>
      PREFIX wdt: <http://www.wikidata.org/prop/direct/>
      PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
      PREFIX skos: <http://www.w3.org/2004/02/skos/core#>

      SELECT DISTINCT ?business ?name ?website
      WHERE {
        ?country rdfs:label ${literal(cleanCountry)}@en.

        VALUES ?cityName { ${cityValues} }

        ?city (rdfs:label|skos:altLabel) ?cityName;
              wdt:P17 ?country.

        ?business (wdt:P159|wdt:P276|wdt:P131) ?city;
                  wdt:P856 ?website;
                  rdfs:label ?name.

        ?business (wdt:P452|wdt:P31) ?industry.

        ?industry rdfs:label ?industryName.

        FILTER(LANG(?name) IN ("en", "ar", "ur"))
        FILTER(LANG(?industryName) = "en")

        FILTER(
          CONTAINS(
            LCASE(STR(?industryName)),
            ${literal(industry)}
          )
        )

        FILTER NOT EXISTS {
          ?business wdt:P31/wdt:P279* wd:Q327333.
        }
      }
      LIMIT ${Math.min(safeLimit * 3, MAX_RESULTS)}
    `;

console.log(
      "[Wikidata Discovery]",
      cleanCountry,
      cleanCity,
      cleanNiche
    );

    const response = await axios.get(
      WIKIDATA_ENDPOINT,
      {
        params: {
          query,
          timeout: "20s",
        },

        timeout: 30000,

        headers: {
          Accept: "application/sparql-results+json",

          "User-Agent":
            "LeadFinder/1.0 (Business discovery)",
        },
      }
    );

    const records =
      response.data?.results?.bindings || [];

    const businesses = [];

    const seen = new Set();

    for (const record of records) {
      const name = record.name?.value?.trim();

      const website = validateWebsite(
        record.website?.value
      );

      const wikidataId =
        record.business?.value?.split("/").pop();

      if (!name || !website || !wikidataId) {
        continue;
      }

      if (!/^Q\d+$/.test(wikidataId)) {
        continue;
      }

      // Exclude government websites
      const hostname = new URL(website).hostname;

      if (
        /(^|\.)(gov|gob|gouv)(\.|$)/i.test(hostname)
      ) {
        continue;
      }

      if (seen.has(wikidataId)) {
        continue;
      }

      seen.add(wikidataId);

      if (businesses.length >= safeLimit) break;
      businesses.push({
        id: `wikidata-${wikidataId}`,

        wikidataId,

        name,

        country: cleanCountry,

        city: cleanCity,

        niche: cleanNiche,

        address: "",

        phone: "",

        website,

        latitude: null,

        longitude: null,

        mapLink: "",

        whatsappFound: false,

        whatsappNumber: null,

        chatbotFound: null,

        identityVerified: false,

        source: "Wikidata",

        sourceUrl:
          `https://www.wikidata.org/wiki/${wikidataId}`,
      });
    }

    console.log(
      "[Wikidata Discovery] Businesses Found:",
      businesses.length
    );

    return {
      success: true,

      total: businesses.length,

      businesses,

      nextPageToken: null,

      source: "Wikidata",

      message: businesses.length
        ? "Businesses discovered successfully."
        : "No matching Wikidata businesses found.",
    };
  } catch (error) {
    console.error(
      "[Wikidata Discovery Error]",
      error.message
    );

    return {
      success: false,

      total: 0,

      businesses: [],

      nextPageToken: null,

      source: "Wikidata",

      message:
        "Business discovery is temporarily unavailable.",
    };
  }
}

module.exports = {
  discoverWikidataBusinesses,
};

