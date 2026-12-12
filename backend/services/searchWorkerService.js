const Search = require("../models/Search");
const SearchResult = require("../models/SearchResult");
const City = require("../models/City");
const CountryNiche = require("../models/CountryNiche");

const config = require("../config/searchConfig");

const {
  recoverInterruptedJobs,
} = require("./searchRecoveryService");

const {
  processCandidate,
} = require("./searchQualificationService");

const {
  checkTransactionSupport,
  commitQualifiedLead,
} = require("./atomicLeadService");

const {
  searchGooglePlaces,
} = require("./googlePlacesService");

const {
  consumeApiRequest,
  recordFailedRequest,
} = require("./dailyUsageService");

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

let workerRunning = false;
let workerTimer = null;

// Update Only Active Jobs
const updateJob = async (jobId, update) => {
  return Search.findOneAndUpdate(
    {
      _id: jobId,
      status: "running",
    },
    update,
    { new: true }
  );
};

// Check Job Status
const isJobRunning = async (jobId) => {
  return Boolean(
    await Search.exists({
      _id: jobId,
      status: "running",
    })
  );
};

// Execute Tracked Google API Request
const fetchBusinesses = async (job, city, pageToken) => {
  const activeJob = await updateJob(job._id, {
    $set: {
      lastHeartbeatAt: new Date(),
    },
  });

  if (!activeJob) return null;

  const usage = await consumeApiRequest(
    job.user,
    "search"
  );

  const countedJob = await Search.findOneAndUpdate(
    {
      _id: job._id,
      status: "running",
      apiRequests: {
        $lt: config.MAX_API_REQUESTS_PER_JOB,
      },
    },
    {
      $inc: {
        apiRequests: 1,
      },
    },
    { new: true }
  );

  if (!countedJob) return null;

  try {
    return await searchGooglePlaces({
      country: job.country,
      city: [city.name, city.admin1]
        .filter(Boolean)
        .join(", "),
      niche: job.niche,
      pageToken,
    });

  } catch (error) {
    await recordFailedRequest(
      job.user,
      usage.date
    ).catch(console.error);

    throw error;
  }
};

// Process Individual Search Job
const processSearchJob = async (job) => {
  try {
    console.log("Processing Search Job:", String(job._id));

    const market = await CountryNiche.exists({
      countryCode: job.countryCode,
      nicheCode: job.nicheCode,
      enabled: true,
    });

    if (!market) {
      throw new Error("Selected market is disabled.");
    }

    const cities = await City.find({
      geonameId: {
        $in: job.cityIds,
      },
      countryCode: job.countryCode,
      enabled: true,
    })
      .sort({
        population: -1,
        geonameId: 1,
      })
      .lean();

    if (cities.length !== job.cityIds.length || !cities.length) {
      throw new Error("Selected city catalog has changed.");
    }

    let totalCandidates = 0;
    let discovered = 0;
    let qualified = 0;
    let rejected = 0;
    let duplicates = 0;
    let processedCities = 0;
    let apiRequests = job.apiRequests || 0;
    let shortfallReason = null;

    searchLoop:
    for (const city of cities) {
      if (!(await isJobRunning(job._id))) return;

      await updateJob(job._id, {
        $set: {
          currentCity: city.name,
          currentCityIndex: processedCities,
          lastHeartbeatAt: new Date(),
        },
      });

      let pageToken = null;

      for (
        let page = 1;
        page <= config.MAX_PAGES_PER_CITY;
        page++
      ) {
        if (!(await isJobRunning(job._id))) return;

        if (apiRequests >= config.MAX_API_REQUESTS_PER_JOB) {
          shortfallReason = "API request budget reached.";
          break searchLoop;
        }

        if (totalCandidates >= config.MAX_CANDIDATES_PER_JOB) {
          shortfallReason = "Candidate limit reached.";
          break searchLoop;
        }

        const marketEnabled = await CountryNiche.exists({
          countryCode: job.countryCode,
          nicheCode: job.nicheCode,
          enabled: true,
        });

        if (!marketEnabled) {
          throw new Error("Market disabled during search.");
        }

        const result = await fetchBusinesses(
          job,
          city,
          pageToken
        );

        if (!result) {
          if (!(await isJobRunning(job._id))) return;

          shortfallReason = "API request budget reached.";
          break searchLoop;
        }

        apiRequests++;

        for (const business of result.businesses || []) {
          if (!(await isJobRunning(job._id))) return;

          if (
            totalCandidates >= config.MAX_CANDIDATES_PER_JOB
          ) {
            shortfallReason = "Candidate limit reached.";
            break searchLoop;
          }

          const placeId = business.googlePlaceId || business.id;

          if (!placeId) continue;

          totalCandidates++;

          const saved = await SearchResult.updateOne(
            {
              searchJob: job._id,
              googlePlaceId: placeId,
            },
            {
              $setOnInsert: {
                searchJob: job._id,
                user: job.user,
                googlePlaceId: placeId,
                country: job.country,
                countryCode: job.countryCode,
                city: city.name,
                geonameId: city.geonameId,
                niche: job.niche,
                qualificationStatus: "pending",
              },
            },
            { upsert: true }
          );

          if (saved.upsertedCount > 0) {
            discovered++;

            const candidate = await SearchResult.findOne({
              searchJob: job._id,
              googlePlaceId: placeId,
            }).lean();

            const outcome = await processCandidate(
              job,
              candidate
            );

            if (outcome.stopped) {
              shortfallReason =
                outcome.reason || "Search stopped.";
              break searchLoop;
            }

            if (!(await isJobRunning(job._id))) return;

            if (outcome.qualified) {
              const committed = await commitQualifiedLead(
                job,
                candidate
              );

              if (!committed.committed) {
                if (!(await isJobRunning(job._id))) return;

                throw new Error(
                  "Qualified result could not be committed."
                );
              }

              qualified = committed.totalLeads;

            } else {
              await SearchResult.updateOne(
                { _id: candidate._id },
                {
                  $set: {
                    qualificationStatus: "rejected",
                  },
                }
              );

              rejected++;
            }

            const latestJob = await Search.findById(
              job._id
            ).select("apiRequests").lean();

            apiRequests = latestJob.apiRequests;

            await updateJob(job._id, {
              $set: {
                totalLeads: qualified,
                rejectedCandidates: rejected,
                progress: Math.min(
                  99,
                  Math.floor(
                    qualified / job.requestedLeads * 100
                  )
                ),
                lastHeartbeatAt: new Date(),
              },
            });

            await sleep(config.API_REQUEST_DELAY_MS);

          } else {
            duplicates++;
          }

          await updateJob(job._id, {
            $set: {
              totalCandidates,
              duplicateCandidates: duplicates,
              lastHeartbeatAt: new Date(),
            },
          });

          if (qualified >= job.requestedLeads) {
            break searchLoop;
          }
        }

        pageToken = result.nextPageToken;

        if (!pageToken) break;

        await sleep(config.API_REQUEST_DELAY_MS);
      }

      processedCities++;

      await updateJob(job._id, {
        $set: {
          processedCities,
          progress: Math.min(
            99,
            Math.round(
              (qualified / job.requestedLeads) * 100
            )
          ),
          lastHeartbeatAt: new Date(),
        },
      });
    }

    // Search and Qualification Completed
    await updateJob(job._id, {
      $set: {
        status: "completed",
        currentCity: "",
        processedCities,
        totalCandidates,
        duplicateCandidates: duplicates,
        completedAt: new Date(),
        progress: 100,
        totalLeads: qualified,
        rejectedCandidates: rejected,
        lastHeartbeatAt: new Date(),
        shortfallReason:
          shortfallReason ||
          (qualified >= job.requestedLeads
            ? null
            : "Search completed with fewer qualified leads than requested."),
      },
    });

    console.log("Discovery completed:", discovered);

  } catch (error) {
    console.error("Search Worker Error:", error.message);

    const limitReached =
      [
        "DAILY_API_LIMIT_REACHED",
        "GLOBAL_API_LIMIT_REACHED",
        "DAILY_LEAD_LIMIT_REACHED",
      ].includes(error.code);

    await updateJob(job._id, {
      $set: {
        status: limitReached ? "paused" : "failed",
        errorMessage: error.message,
        ...(limitReached
          ? { pausedAt: new Date() }
          : { completedAt: new Date() }),
      },
    });
  }
};

// Claim Pending Job Atomically
const runWorker = async () => {
  if (workerRunning || !config.WORKER_ENABLED) return;

  workerRunning = true;

  try {
    const job = await Search.findOneAndUpdate(
      {
        status: "pending",
        countryCode: { $ne: "" },
        "cityIds.0": { $exists: true },
        apiRequests: 0,
      },
      {
        $set: {
          status: "running",
          startedAt: new Date(),
          lastHeartbeatAt: new Date(),
        },
      },
      {
        new: true,
        sort: { createdAt: 1 },
      }
    );

    if (job) {
      await processSearchJob(job);
    }

  } catch (error) {
    console.error("Worker Queue Error:", error.message);

  } finally {
    workerRunning = false;
  }
};

// Start Background Worker
const startSearchWorker = async () => {
  if (!config.WORKER_ENABLED) {
    console.log("Search Worker Disabled");
    return;
  }

  if (workerTimer) return;

  const transactionSupported =
    await checkTransactionSupport();

  if (!transactionSupported) {
    console.error(
      "Search Worker blocked: MongoDB replica set required."
    );
    return;
  }

  await SearchResult.init();

  const DailyUsage = require("../models/DailyUsage");
  await DailyUsage.init();

  // Recover Interrupted Jobs Before Starting Worker
  await recoverInterruptedJobs();

  console.log("Background Search Worker Started");

  workerTimer = setInterval(
    runWorker,
    config.WORKER_POLL_INTERVAL_MS
  );

  void runWorker();
};

// Stop Background Worker
const stopSearchWorker = () => {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
};

module.exports = {
  processSearchJob,
  startSearchWorker,
  stopSearchWorker,
};






