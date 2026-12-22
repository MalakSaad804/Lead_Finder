const readInteger = (name, fallback, min, max) => {
  const value = Number(
    process.env[name] ?? fallback
  );

  if (
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(
      `Invalid search configuration: ${name}`
    );
  }

  return value;
};

const searchConfig = Object.freeze({

  // Worker Activation
  WORKER_ENABLED:
    process.env.SEARCH_WORKER_ENABLED === "true",

  // Explicit approval gate for automated background use of the provider.
  BACKGROUND_PROVIDER_APPROVED: process.env.BACKGROUND_PROVIDER_APPROVED === "true",

  // Lead Count
  MIN_REQUESTED_LEADS: 10,

  MAX_REQUESTED_LEADS: 200,

  DEFAULT_REQUESTED_LEADS: 50,

  // Optional higher-tier contact fields. Explicit billing approval required.
  SEARCH_CONTACT_FIELDS_ENABLED: process.env.SEARCH_CONTACT_FIELDS_ENABLED === "true",

  // Google Places Request Limits
  MAX_API_REQUESTS_PER_JOB: readInteger(
    "MAX_API_REQUESTS_PER_JOB",
    30,
    1,
    500
  ),

  MAX_PAGES_PER_CITY: readInteger(
    "MAX_PAGES_PER_CITY",
    3,
    1,
    3
  ),

  MAX_CANDIDATES_PER_JOB: readInteger(
    "MAX_CANDIDATES_PER_JOB",
    200,
    10,
    1000
  ),

  // Daily User Limits
  DAILY_LEAD_LIMIT: readInteger(
    "DAILY_LEAD_LIMIT",
    200,
    10,
    10000
  ),

  DAILY_API_REQUEST_LIMIT: readInteger(
    "DAILY_API_REQUEST_LIMIT",
    100,
    1,
    10000
  ),

  // Background Worker Settings
  WORKER_CONCURRENCY: 1,

  WORKER_POLL_INTERVAL_MS: 3000,

  API_REQUEST_DELAY_MS: 1000,

  JOB_HEARTBEAT_INTERVAL_MS: 10000,

  JOB_STALE_TIMEOUT_MS: 120000,

  // Retry Settings
  MAX_RETRIES: 3,

  RETRY_DELAY_MS: 5000,

  // Website Inspection Settings
  MANUAL_WEBSITE_INSPECTION_ENABLED: process.env.MANUAL_WEBSITE_INSPECTION_ENABLED === "true",
  WEBSITE_INSPECTION_ENABLED: process.env.WEBSITE_INSPECTION_ENABLED === "true",

  WEBSITE_TIMEOUT_MS: 30000,

  // Qualification Rules
  WHATSAPP_REQUIRED: true,

  // Data Storage
  STORE_GOOGLE_PLACE_ID_ONLY: true,

});

module.exports = searchConfig;
