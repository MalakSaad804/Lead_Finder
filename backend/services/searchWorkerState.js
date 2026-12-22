const config = require("../config/searchConfig");

let ready = false;
let reason = "Background worker has not started.";

function getWorkerAvailability() {
  if (!config.WORKER_ENABLED) {
    return { ready: false, maxApiRequestsPerJob: config.MAX_API_REQUESTS_PER_JOB, reason: "Background qualified search is disabled. Contact your administrator." };
  }
  if (!config.BACKGROUND_PROVIDER_APPROVED) {
    return { ready: false, maxApiRequestsPerJob: config.MAX_API_REQUESTS_PER_JOB, reason: "Background provider access has not been approved." };
  }
  if (!config.WEBSITE_INSPECTION_ENABLED) {
    return { ready: false, maxApiRequestsPerJob: config.MAX_API_REQUESTS_PER_JOB, reason: "Website qualification is disabled. Contact your administrator." };
  }
  if (!process.env.GOOGLE_PLACES_API_KEY?.trim()) {
    return { ready: false, maxApiRequestsPerJob: config.MAX_API_REQUESTS_PER_JOB, reason: "Google Places API is not configured." };
  }
  return { ready, maxApiRequestsPerJob: config.MAX_API_REQUESTS_PER_JOB, reason: ready ? null : reason };
}

function setWorkerReady(value, message = null) {
  ready = value;
  reason = message || "Background worker is unavailable.";
}

module.exports = { getWorkerAvailability, setWorkerReady };
