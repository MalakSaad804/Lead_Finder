const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { qualifyLead, extractWhatsAppNumber } = require("../services/leadQualificationService");
const { activeJobFilter, targetProgress } = require("../services/searchJobLease");

test("published WhatsApp link qualifies without inventing account activity or Hot status", () => {
  const result = qualifyLead({
    business: { website: "https://example.com", businessStatus: "OPERATIONAL" },
    inspection: { success: true, whatsappLink: "https://wa.me/12345678901", chatbotFound: null },
    filters: { whatsappConfirmedOnly: true },
  });
  assert.equal(result.qualified, true);
  assert.equal(result.whatsappStatus, "published_link");
  assert.equal(result.whatsappType, "unknown");
  assert.equal(result.category, "Warm");
  assert.equal(result.chatbotFound, null);
  assert.equal(extractWhatsAppNumber("https://wa.me.evil.invalid/12345678901"), null);
  assert.equal(extractWhatsAppNumber("https://wa.me/message/ABC"), null);
});

test("unknown chatbot and unverified manual operation are excluded when required", () => {
  const input = { business: { website: "https://example.com" },
    inspection: { success: true, whatsappLink: "https://wa.me/12345678901", chatbotFound: null } };
  assert.equal(qualifyLead({ ...input, filters: { withoutChatbotOnly: true } }).qualified, false);
  assert.equal(qualifyLead({ ...input, filters: { manualWhatsAppOnly: true } }).qualified, false);
  assert.equal(qualifyLead({ ...input, inspection: null }).qualified, false);
});

test("claim filters require a token and progress reflects actual yield", () => {
  assert.throws(() => activeJobFilter({ _id: "job" }));
  assert.equal(activeJobFilter({ _id: "job", user: "user", workerToken: "a" }).workerToken, "a");
  assert.equal(targetProgress(3, 10), 30);
  assert.equal(targetProgress(12, 10), 100);
});

function makeWorker({ initial = {}, pending = [], responseIds = [], maxRequests = 10, cancelOnInspect = false } = {}) {
  const job = {
    _id: "job", user: "user", workerToken: "claim", status: "running",
    country: "United States", countryCode: "US", niche: "Clinics", nicheCode: "CLINICS",
    cityIds: [101, 102], requestedLeads: 3, totalCandidates: 0, totalLeads: 0,
    apiRequests: 0, processedCities: 1, rejectedCandidates: 0, duplicateCandidates: 0,
    ...initial,
  };
  const results = pending.map((id, index) => ({ _id: String(index), searchJob: "job", user: "user", googlePlaceId: id, qualificationStatus: "pending" }));
  const queries = [];
  const languages = [];
  const inspected = [];
  const published = [];
  let nextId = 100;
  const matches = (doc, query) => Object.entries(query).every(([key, value]) =>
    value && typeof value === "object" && "$lt" in value ? doc[key] < value.$lt : doc[key] === value);
  const apply = (doc, update) => {
    Object.assign(doc, update.$set || {});
    for (const [key, value] of Object.entries(update.$inc || {})) doc[key] = (doc[key] || 0) + value;
  };
  const query = value => ({
    lean() { return Promise.resolve(value && structuredClone(value)); },
    session() { return this; }, sort() { return this; }, select() { return this; },
    then(resolve, reject) { return Promise.resolve(value && structuredClone(value)).then(resolve, reject); },
  });
  const Search = {
    findOne: filter => query(matches(job, filter) ? job : null),
    exists: async filter => matches(job, filter),
    findOneAndUpdate: (filter, update) => {
      if (!matches(job, filter)) return query(null);
      apply(job, update); return query(job);
    },
    updateOne: async (filter, update) => {
      if (!matches(job, filter)) return { modifiedCount: 0 };
      apply(job, update); return { modifiedCount: 1 };
    },
  };
  const SearchResult = {
    countDocuments: async filter => results.filter(item => matches(item, filter)).length,
    findOne: filter => query(results.find(item => matches(item, filter))),
    exists: filter => query(results.find(item => matches(item, filter))),
    create: async docs => { for (const doc of docs) results.push({ _id: String(nextId++), ...doc }); },
    updateOne: async (filter, update) => {
      const item = results.find(result => matches(result, filter));
      if (!item) return { modifiedCount: 0 };
      apply(item, update); return { modifiedCount: 1 };
    },
  };
  const config = { MAX_API_REQUESTS_PER_JOB: maxRequests, MAX_CANDIDATES_PER_JOB: 20, MAX_PAGES_PER_CITY: 3,
    MAX_RETRIES: 0, RETRY_DELAY_MS: 0, API_REQUEST_DELAY_MS: 0, JOB_HEARTBEAT_INTERVAL_MS: 100000 };
  const services = {
    mongoose: { startSession: async () => ({ withTransaction: fn => fn(), endSession: async () => {} }) },
    "node:crypto": require("node:crypto"),
    "../models/Search": Search,
    "../models/SearchResult": SearchResult,
    "../models/City": { find: () => query([{ geonameId: 102, name: "Second" }, { geonameId: 101, name: "First" }]) },
    "../models/CountryNiche": { exists: async () => true },
    "../models/User": { exists: async () => true },
    "../config/searchConfig": config,
    "./searchRecoveryService": { recoverInterruptedJobs: async () => {} },
    "./searchQualificationService": { processCandidate: async (_job, candidate) => {
      inspected.push(candidate.googlePlaceId);
      job.apiRequests++;
      if (cancelOnInspect) { job.workerToken = "another-claim"; job.status = "running"; return { stopped: true }; }
      return { qualified: true, contactEvidence: { contacts: [{ number: "+12025550123", pageUrl: "https://example.test/contact" }] } };
    } },
    "./liveContactEvidence": { liveContactCache: { publish: (user, jobId, result, evidence) => {
      assert.equal(results.find(item => item._id === result).qualificationStatus, "qualified");
      published.push({ user, jobId, result, evidence });
    } } },
    "./atomicLeadService": { commitQualifiedLead: async (_job, candidate) => {
      if (!matches(job, activeJobFilter(_job))) return { committed: false };
      results.find(item => item._id === candidate._id).qualificationStatus = "qualified";
      ++job.totalLeads;
      return { committed: true, totalLeads: job.totalLeads };
    } },
    "./googlePlacesService": { searchGooglePlaces: async ({ city, languageCode }) => {
      queries.push(city);
      languages.push(languageCode);
      return { businesses: responseIds.map(id => ({ id })), nextPageToken: null };
    } },
    "./dailyUsageService": { consumeApiRequest: async () => ({ date: "test" }), recordFailedRequest: async () => {} },
    "./searchJobLease": { activeJobFilter, targetProgress },
    "./discoveryKeywords": require("../services/discoveryKeywords"),
    "./searchWorkerState": { getWorkerAvailability: () => ({ ready: true }), setWorkerReady: () => {} },
  };
  const mod = { exports: {} };
  const code = fs.readFileSync(path.join(__dirname, "../services/searchWorkerService.js"), "utf8");
  vm.runInNewContext(code, {
    module: mod, require: key => {
      assert.ok(Object.hasOwn(services, key), `Unexpected dependency: ${key}`); return services[key];
    },
    console, setInterval, clearInterval, setTimeout, clearTimeout,
  });
  return { job, results, queries, languages, inspected, published, run: () => mod.exports.processSearchJob(structuredClone(job)) };
}

test("actual worker resumes pending candidate, skips completed city, and does not duplicate", async () => {
  const fixture = makeWorker({ pending: ["existing"], responseIds: ["existing", "new1", "new2"] });
  await fixture.run();
  assert.deepEqual(fixture.queries, ["Second"]);
  assert.deepEqual(fixture.inspected, ["existing", "new1", "new2"]);
  assert.equal(fixture.results.length, 3);
  assert.equal(fixture.job.totalLeads, 3);
  assert.equal(fixture.published.length, 3);
  assert.ok(fixture.published.every(item => item.user === "user" && item.jobId === "job" && item.evidence.contacts.length === 1));
  assert.equal(fixture.job.duplicateCandidates, 1);
  assert.equal(fixture.job.status, "completed");
  assert.equal(fixture.job.progress, 100);
});

test("shortfall is partial and progress is not falsely 100%", async () => {
  const fixture = makeWorker({ pending: ["existing"], responseIds: ["existing"] });
  await fixture.run();
  assert.equal(fixture.job.status, "partial");
  assert.equal(fixture.job.progress, 33);
  assert.equal(fixture.job.processedCities, 2);
});

test("job API budget prevents further calls and keeps pending candidates for diagnosis", async () => {
  const fixture = makeWorker({ pending: ["existing"], maxRequests: 1, initial: { apiRequests: 1 } });
  await fixture.run();
  assert.equal(fixture.job.status, "partial");
  assert.equal(fixture.queries.length, 0);
  assert.equal(fixture.inspected.length, 0);
  assert.equal(fixture.results[0].qualificationStatus, "pending");
});

test("old worker cannot write into newly claimed job", async () => {
  const fixture = makeWorker({ pending: ["existing"], cancelOnInspect: true });
  await fixture.run();
  assert.equal(fixture.job.workerToken, "another-claim");
  assert.equal(fixture.job.status, "running");
  assert.equal(fixture.results[0].qualificationStatus, "pending");
  assert.equal(fixture.job.totalLeads, 0);
  assert.equal(fixture.published.length, 0);
});

test("Gulf worker tries both discovery languages inside the same request cap", async () => {
  const fixture = makeWorker({
    initial: { countryCode: "AE", country: "United Arab Emirates", nicheCode: "REAL_ESTATE", niche: "Real Estate" },
    responseIds: ["same-business"], maxRequests: 3,
  });
  await fixture.run();
  assert.deepEqual(fixture.languages, ["en", "ar"]);
  assert.equal(fixture.job.apiRequests, 3);
  assert.equal(fixture.results.length, 1);
  assert.equal(fixture.job.status, "partial");
});
