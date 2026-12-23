const axios = require("axios");

const WIKIDATA_API =
  "https://www.wikidata.org/w/api.php";

const MAX_ATTEMPTS = 3;

// ========================================
// Helper Functions
// ========================================

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const normalizeText = (value = "") =>
  String(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// ========================================
// Wikidata API Request With Retry
// ========================================

async function request(params) {
  for (
    let attempt = 1;
    attempt <= MAX_ATTEMPTS;
    attempt++
  ) {
    try {
      const response = await axios.get(
        WIKIDATA_API,
        {
          params: {
            ...params,
            format: "json",
            maxlag: 5,
          },

          timeout: 15000,

          headers: {
            "User-Agent":
              "LeadFinder/1.0 (Wikidata website lookup)",

            Accept: "application/json",
          },
        }
      );

      const data = response.data;

      // Handle Wikidata server lag
      if (data.error?.code === "maxlag") {
        const error = new Error(
          data.error.info ||
            "Wikidata server is temporarily busy."
        );

        error.retryable = true;

        error.retryAfter =
          response.headers?.["retry-after"];

        throw error;
      }

      if (data.error) {
        throw new Error(
          data.error.info ||
            "Wikidata request failed."
        );
      }

      return data;
    } catch (error) {
      const status = error.response?.status;

      const retryable =
        error.retryable === true ||
        status === 429 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        error.code === "ECONNABORTED" ||
        error.code === "ETIMEDOUT" ||
        error.code === "ECONNRESET";

      if (
        !retryable ||
        attempt === MAX_ATTEMPTS
      ) {
        throw error;
      }

      const retryAfter =
        error.retryAfter ||
        error.response?.headers?.["retry-after"];

      let retryAfterMs = 0;

      if (retryAfter) {
        if (/^\d+$/.test(String(retryAfter))) {
          retryAfterMs =
            Number(retryAfter) * 1000;
        } else {
          const retryDate = Date.parse(retryAfter);

          if (Number.isFinite(retryDate)) {
            retryAfterMs = Math.max(
              0,
              retryDate - Date.now()
            );
          }
        }
      }

      const delay = Math.max(
        attempt * 60000,
        retryAfterMs
      );

      // Avoid excessively long blocking requests
      if (delay > 180000) {
        throw new Error(
          "Wikidata requested a longer retry delay. Please try again later."
        );
      }

      console.log(
        `[Wikidata] Attempt ${attempt}/${MAX_ATTEMPTS} failed.`
      );

      console.log(
        `[Wikidata] Retrying in ${delay / 1000} seconds...`
      );

      await sleep(delay);
    }
  }
}

// ========================================
// Validate Website URL
// ========================================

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

// ========================================
// Get Wikidata Claim IDs
// ========================================

function getClaimIds(entity, property) {
  return [
    ...new Set(
      (entity?.claims?.[property] || [])
        .filter(
          (claim) => claim.rank !== "deprecated"
        )
        .map(
          (claim) =>
            claim.mainsnak?.datavalue?.value?.id
        )
        .filter(Boolean)
    ),
  ];
}

// ========================================
// Get Business Names and Aliases
// ========================================

function getNames(entity) {
  const labels = Object.values(
    entity?.labels || {}
  ).map((item) => item.value);

  const aliases = Object.values(
    entity?.aliases || {}
  )
    .flat()
    .map((item) => item.value);

  return [
    ...new Set(
      [...labels, ...aliases].filter(Boolean)
    ),
  ];
}

// ========================================
// Business Name Matching Score
// ========================================

function nameScore(input, candidate) {
  const first = normalizeText(input);
  const second = normalizeText(candidate);

  if (!first || !second) return 0;

  if (first === second) return 100;

  const a = new Set(first.split(" "));
  const b = new Set(second.split(" "));

  const common = [...a].filter(
    (word) => b.has(word)
  ).length;

  const total = new Set([...a, ...b]).size;

  return Math.round((common / total) * 100);
}

// ========================================
// Country and City Matching
// ========================================

function matchesLocation(entity, value) {
  if (!value || !entity) return false;

  return getNames(entity).some(
    (name) =>
      normalizeText(name) === normalizeText(value)
  );
}

// ========================================
// Main Website Discovery Service
// ========================================

async function discoverWebsite({
  businessName,
  country = "",
  city = "",
  aliases = [],
} = {}) {
  try {
    if (
      typeof businessName !== "string" ||
      !businessName.trim()
    ) {
      throw new Error(
        "Business name is required."
      );
    }

    const searchNames = [
      ...new Set([
        businessName.trim(),

        ...(Array.isArray(aliases)
          ? aliases
              .filter(
                (name) =>
                  typeof name === "string" &&
                  name.trim()
              )
              .map((name) => name.trim())
          : []),
      ]),
    ].slice(0, 3);

    const matchedIds = new Set();

    // ========================================
    // Search English and Arabic Names
    // ========================================

    for (const name of searchNames) {
      for (const language of ["en", "ar"]) {
        console.log(
          `[Website Discovery] Searching: ${name} (${language})`
        );

        const result = await request({
          action: "wbsearchentities",
          search: name,
          language,
          type: "item",
          limit: 5,
        });

        for (const item of result.search || []) {
          if (item.id) {
            matchedIds.add(item.id);
          }
        }

        await sleep(1000);
      }
    }

    if (!matchedIds.size) {
      return {
        success: true,
        found: false,
        businessName,
        country,
        city,
        totalCandidates: 0,
        bestCandidate: null,
        candidates: [],
        message: "No Wikidata candidates found.",
      };
    }

    // ========================================
    // Fetch Business Entity Details
    // ========================================

    const entityData = await request({
      action: "wbgetentities",
      ids: [...matchedIds].join("|"),
      props: "labels|aliases|descriptions|claims",
      languages: "en|ar",
    });

    const entities = Object.values(
      entityData.entities || {}
    );

    // ========================================
    // Collect Country and City Information
    // ========================================

    const locationIds = [
      ...new Set(
        entities.flatMap((entity) => [
          ...getClaimIds(entity, "P17"),
          ...getClaimIds(entity, "P159"),
          ...getClaimIds(entity, "P276"),
        ])
      ),
    ];

    const locations = {};

    for (
      let index = 0;
      index < locationIds.length;
      index += 50
    ) {
      await sleep(1000);

      const locationData = await request({
        action: "wbgetentities",

        ids: locationIds
          .slice(index, index + 50)
          .join("|"),

        props: "labels|aliases",
        languages: "en|ar",
      });

      Object.assign(
        locations,
        locationData.entities || {}
      );
    }

    // ========================================
    // Extract Official Website Candidates
    // ========================================

    const candidates = [];

    for (const entity of entities) {
      const names = getNames(entity);

      const score = Math.max(
        0,

        ...searchNames.flatMap((input) =>
          names.map((name) =>
            nameScore(input, name)
          )
        )
      );

      if (score < 50) continue;

      const countryIds = getClaimIds(
        entity,
        "P17"
      );

      const cityIds = [
        ...getClaimIds(entity, "P159"),
        ...getClaimIds(entity, "P276"),
      ];

      const countryMatched = countryIds.some(
        (id) =>
          matchesLocation(
            locations[id],
            country
          )
      );

      const cityMatched = cityIds.some(
        (id) =>
          matchesLocation(locations[id], city)
      );

      const websiteClaims =
        entity.claims?.P856 || [];

      for (const claim of websiteClaims) {
        if (claim.rank === "deprecated") {
          continue;
        }

        const website = validateWebsite(
          claim.mainsnak?.datavalue?.value
        );

        if (!website) continue;

        candidates.push({
          businessName:
            entity.labels?.en?.value ||
            entity.labels?.ar?.value ||
            businessName,

          website,

          description:
            entity.descriptions?.en?.value ||
            entity.descriptions?.ar?.value ||
            "",

          country,
          city,

          nameMatchScore: score,

          countryMatched,
          cityMatched,

          matchScore:
            score +
            (countryMatched ? 20 : 0) +
            (cityMatched ? 20 : 0),

          wikidataId: entity.id,

          source: "Wikidata",

          sourceUrl:
            `https://www.wikidata.org/wiki/${entity.id}`,

          identityVerified: false,

          requiresIdentityVerification: true,
        });
      }
    }

    // ========================================
    // Sort Candidates
    // ========================================

    candidates.sort(
      (a, b) => b.matchScore - a.matchScore
    );

    // ========================================
    // Remove Duplicate Candidates
    // ========================================

    const uniqueCandidates = [
      ...new Map(
        candidates.map((item) => [
          `${item.wikidataId}|${item.website}`,
          item,
        ])
      ).values(),
    ];

    // ========================================
    // Return Discovery Result
    // ========================================

    return {
      success: true,

      found: uniqueCandidates.length > 0,

      businessName,
      country,
      city,

      totalCandidates:
        uniqueCandidates.length,

      bestCandidate:
        uniqueCandidates[0] || null,

      candidates: uniqueCandidates,

      requiresIdentityVerification: true,

      message: uniqueCandidates.length
        ? "Website candidates found."
        : "No suitable website candidates found.",
    };
  } catch (error) {
    console.error(
      "[Website Discovery Error]",
      error.message
    );

    return {
      success: false,
      found: false,
      businessName,
      country,
      city,
      totalCandidates: 0,
      bestCandidate: null,
      candidates: [],
      message: error.message,
    };
  }
}

// ========================================
// Export Service
// ========================================

module.exports = {
  discoverWebsite,
};