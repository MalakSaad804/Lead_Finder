const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const Search = require("../models/Search");
const SearchResult = require("../models/SearchResult");
const City = require("../models/City");
const CountryNiche = require("../models/CountryNiche");
const User = require("../models/User");
const config = require("../config/searchConfig");
const { recoverInterruptedJobs } = require("./searchRecoveryService");
const { processCandidate } = require("./searchQualificationService");
const { liveContactCache } = require("./liveContactEvidence");
const { checkTransactionSupport, commitQualifiedLead } = require("./atomicLeadService");
const { searchGooglePlaces } = require("./googlePlacesService");
const { discoveryVariants } = require("./discoveryKeywords");
const { consumeApiRequest, recordFailedRequest } = require("./dailyUsageService");
const { activeJobFilter, targetProgress } = require("./searchJobLease");
const { getWorkerAvailability, setWorkerReady } = require("./searchWorkerState");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let workerRunning = false;
let workerTimer = null;

const updateJob = (job, update, extra = {}) =>
  Search.findOneAndUpdate({ ...activeJobFilter(job), ...extra }, update, { new: true });
const currentJob = job => Search.findOne(activeJobFilter(job)).lean();
const isJobRunning = job => Search.exists(activeJobFilter(job));
const jobStopped = () => Object.assign(new Error("Search job is no longer active."), { code: "JOB_STOPPED" });
const budgetReached = () => Object.assign(new Error("Job API request budget reached."), { code: "JOB_API_BUDGET" });

async function transaction(operation) {
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => operation(session)); }
  finally { await session.endSession(); }
}

// Persist a complete discovery page and counters together, before any candidate inspection.
async function savePage(job, city, businesses) {
  const ids = businesses.map(item => item.googlePlaceId || item.id)
    .filter(id => typeof id === "string" && /^[A-Za-z0-9_-]{1,1024}$/.test(id));
  const unique = [...new Set(ids)];
  return transaction(async session => {
    // Lock the job document so cancellation/resume cannot race a candidate write.
    const active = await Search.findOneAndUpdate(activeJobFilter(job),
      { $set: { lastHeartbeatAt: new Date() } }, { new: true, session });
    if (!active) throw jobStopped();
    let available = Math.max(0, config.MAX_CANDIDATES_PER_JOB - active.totalCandidates);
    let discovered = 0;
    let duplicates = ids.length - unique.length;
    for (const id of unique) {
      const existing = await SearchResult.exists({ searchJob: job._id, googlePlaceId: id }).session(session);
      if (existing) { duplicates++; continue; }
      if (available === 0) break;
      await SearchResult.create([{
        searchJob: job._id, user: job.user, googlePlaceId: id,
        country: job.country, countryCode: job.countryCode, city: city.name,
        geonameId: city.geonameId, niche: job.niche, qualificationStatus: "pending",
      }], { session });
      available--;
      discovered++;
    }
    await Search.updateOne(activeJobFilter(job), {
      $inc: { totalCandidates: discovered, duplicateCandidates: duplicates },
    }, { session });
    return discovered;
  });
}

async function rejectCandidate(job, candidate) {
  return transaction(async session => {
    const active = await Search.findOneAndUpdate(activeJobFilter(job),
      { $set: { lastHeartbeatAt: new Date() } }, { new: true, session });
    if (!active) throw jobStopped();
    const changed = await SearchResult.updateOne({
      _id: candidate._id, searchJob: job._id, user: job.user, qualificationStatus: "pending",
    }, { $set: { qualificationStatus: "rejected" } }, { session });
    if (changed.modifiedCount) await Search.updateOne(activeJobFilter(job),
      { $inc: { rejectedCandidates: 1 } }, { session });
  });
}

async function checkAccess(job) {
  if (!(await isJobRunning(job))) throw jobStopped();
  const user = await User.exists({ _id: job.user, isActive: { $ne: false } });
  const market = await CountryNiche.exists({
    countryCode: job.countryCode, nicheCode: job.nicheCode, enabled: true,
  });
  if (!user || !market) throw new Error("User account or selected market is disabled.");
}

async function fetchBusinesses(job, city, pageToken, variant) {
  await checkAccess(job);
  const reserved = await updateJob(job, {
    $inc: { apiRequests: 1 }, $set: { lastHeartbeatAt: new Date() },
  }, { apiRequests: { $lt: config.MAX_API_REQUESTS_PER_JOB } });
  if (!reserved) {
    if (!(await isJobRunning(job))) throw jobStopped();
    throw budgetReached();
  }
  let usage;
  try { usage = await consumeApiRequest(job.user, "search"); }
  catch (error) {
    if (["DAILY_API_LIMIT_REACHED", "GLOBAL_API_LIMIT_REACHED"].includes(error.code)) {
      await updateJob(job, { $inc: { apiRequests: -1 } });
    }
    throw error;
  }
  if (!(await isJobRunning(job))) throw jobStopped();
  try {
    return await searchGooglePlaces({
      country: variant.country || job.country, city: [city.name, city.admin1].filter(Boolean).join(", "),
      niche: variant.niche || job.niche, pageToken, languageCode: variant.languageCode,
    });
  } catch (error) {
    await recordFailedRequest(job.user, usage.date).catch(console.error);
    throw error;
  }
}

// Retry temporary provider failures only; every retry reserves another API request.
async function withRetry(job, operation) {
  for (let attempt = 0; ; attempt++) {
    await checkAccess(job);
    try { return await operation(); }
    catch (error) {
      if (!error.retryable || attempt >= config.MAX_RETRIES) throw error;
      await sleep(config.RETRY_DELAY_MS * (attempt + 1));
    }
  }
}

async function processPending(job) {
  while (true) {
    const active = await currentJob(job);
    if (!active) throw jobStopped();
    if (active.totalLeads >= active.requestedLeads) return true;
    const candidate = await SearchResult.findOne({
      searchJob: job._id, user: job.user, qualificationStatus: "pending",
    }).sort({ createdAt: 1, _id: 1 }).lean();
    if (!candidate) return false;
    if (active.apiRequests >= config.MAX_API_REQUESTS_PER_JOB) throw budgetReached();
    const outcome = await withRetry(job, () => processCandidate(job, candidate));
    if (outcome.stopped) {
      if (!(await isJobRunning(job))) throw jobStopped();
      throw budgetReached();
    }
    if (outcome.qualified) {
      const committed = await commitQualifiedLead(job, candidate);
      if (!committed.committed) throw jobStopped();
      liveContactCache.publish(job.user, job._id, candidate._id, outcome.contactEvidence);
    } else {
      await rejectCandidate(job, candidate);
    }
    await sleep(config.API_REQUEST_DELAY_MS);
  }
}

async function finish(job, reason = null) {
  const active = await currentJob(job);
  if (!active) return;
  const reached = active.totalLeads >= active.requestedLeads;
  await updateJob(job, { $set: {
    status: reached ? "completed" : "partial",
    progress: targetProgress(active.totalLeads, active.requestedLeads),
    currentCity: "", completedAt: new Date(), workerToken: null,
    shortfallReason: reached ? null : (reason || "Available cities exhausted before the requested target."),
    errorMessage: null,
  } });
}

async function processSearchJob(job) {
  let heartbeat;
  try {
    await checkAccess(job);
    // Preserve original order even when catalog populations change.
    const found = await City.find({
      geonameId: { $in: job.cityIds }, countryCode: job.countryCode, enabled: true,
    }).lean();
    const byId = new Map(found.map(city => [city.geonameId, city]));
    const cities = job.cityIds.map(id => byId.get(id));
    if (!cities.length || cities.some(city => !city)) throw new Error("Selected city catalog has changed.");

    heartbeat = setInterval(() => {
      updateJob(job, { $set: { lastHeartbeatAt: new Date() } }).catch(error =>
        console.error("Worker heartbeat:", error.message));
    }, config.JOB_HEARTBEAT_INTERVAL_MS);

    // Repair counters for old jobs created before atomic discovery/rejection.
    const totalCandidates = await SearchResult.countDocuments({ searchJob: job._id, user: job.user });
    const totalLeads = await SearchResult.countDocuments({ searchJob: job._id, user: job.user, qualificationStatus: "qualified" });
    const rejectedCandidates = await SearchResult.countDocuments({ searchJob: job._id, user: job.user, qualificationStatus: "rejected" });
    if (!(await updateJob(job, { $set: {
      totalCandidates, totalLeads, rejectedCandidates,
      progress: targetProgress(totalLeads, job.requestedLeads),
    } }))) return;

    if (await processPending(job)) return finish(job);

    // Restart only the interrupted city, not previous completed cities. Tokens may expire.
    for (let index = job.processedCities || 0; index < cities.length; index++) {
      await checkAccess(job);
      const city = cities[index];
      await updateJob(job, { $set: { currentCity: city.name, currentCityIndex: index } });
      // Round-robin first pages of English/Arabic variants within the existing per-city cap.
      const variants = discoveryVariants(job.countryCode, job.nicheCode).map(variant => ({ variant, pageToken: undefined }));
      for (let page = 0; page < config.MAX_PAGES_PER_CITY && variants.length; page++) {
        const current = variants.shift();
        const active = await currentJob(job);
        if (!active) throw jobStopped();
        if (active.totalCandidates >= config.MAX_CANDIDATES_PER_JOB) return finish(job, "Candidate budget reached.");
        const result = await withRetry(job, () => fetchBusinesses(job, city, current.pageToken, current.variant));
        if (!Array.isArray(result?.businesses)) throw new Error("Invalid discovery response.");
        await savePage(job, city, result.businesses);
        if (await processPending(job)) return finish(job);
        if (result.nextPageToken) variants.push({ variant: current.variant, pageToken: result.nextPageToken });
        if (variants.length) await sleep(config.API_REQUEST_DELAY_MS);
      }
      await updateJob(job, { $set: { processedCities: index + 1, currentCityIndex: index + 1 } });
    }
    await finish(job);
  } catch (error) {
    if (error.code === "JOB_STOPPED") return;
    if (error.code === "JOB_API_BUDGET") return finish(job, error.message);
    const paused = ["DAILY_API_LIMIT_REACHED", "GLOBAL_API_LIMIT_REACHED", "DAILY_LEAD_LIMIT_REACHED", "GOOGLE_QUOTA"].includes(error.code);
    await updateJob(job, { $set: {
      status: paused ? "paused" : "failed",
      workerToken: null, currentCity: "", errorMessage: error.message,
      ...(paused ? { pausedAt: new Date() } : { completedAt: new Date() }),
    } });
  } finally {
    clearInterval(heartbeat);
  }
}

async function runWorker() {
  if (workerRunning || !getWorkerAvailability().ready) return;
  workerRunning = true;
  try {
    await recoverInterruptedJobs();
    const token = randomUUID();
    const job = await Search.findOneAndUpdate({
      status: "pending", countryCode: { $ne: "" }, "cityIds.0": { $exists: true },
    }, { $set: { status: "running", workerToken: token, lastHeartbeatAt: new Date() } },
    { new: true, sort: { createdAt: 1 }, }).select("+workerToken");
    if (job) {
      if (!job.startedAt) await updateJob(job, { $set: { startedAt: new Date() } });
      await processSearchJob(job);
    }
  } catch (error) { console.error("Worker queue:", error.message); }
  finally { workerRunning = false; }
}

async function startSearchWorker() {
  if (workerTimer) return;
  if (!config.WORKER_ENABLED || !config.BACKGROUND_PROVIDER_APPROVED || !config.WEBSITE_INSPECTION_ENABLED ||
      !process.env.GOOGLE_PLACES_API_KEY?.trim()) {
    console.log("Search Worker Disabled");
    return;
  }
  try {
    if (!(await checkTransactionSupport())) {
      setWorkerReady(false, "Background search requires a MongoDB replica set.");
      return;
    }
    await SearchResult.init();
    await require("../models/DailyUsage").init();
    await require("../models/GlobalUsage").init();
    await recoverInterruptedJobs();
    setWorkerReady(true);
    workerTimer = setInterval(runWorker, config.WORKER_POLL_INTERVAL_MS);
    void runWorker();
    console.log("Background Search Worker Started");
  } catch (error) {
    setWorkerReady(false, "Background worker could not initialize.");
    console.error("Worker startup:", error.message);
  }
}

function stopSearchWorker() {
  clearInterval(workerTimer);
  workerTimer = null;
  setWorkerReady(false);
}
module.exports = { processSearchJob, startSearchWorker, stopSearchWorker };
