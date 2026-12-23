const crypto = require("crypto");

const FreeSearchJob = require("../models/FreeSearchJob");
const FreeSearchResult = require("../models/FreeSearchResult");

const {
  discoverFreeSearchBusinesses,
} = require("./freeSearchDiscoveryService");

const {
  inspectBusiness,
} = require("./freeLeadInspectionService");

const CONCURRENCY = 2;
const POLL_INTERVAL = 3000;
const HEARTBEAT_INTERVAL = 10000;
const STALE_TIMEOUT = 120000;

let timer = null;
let busy = false;
let enabled = false;

// Running job filter
const jobFilter = (job) => ({
  _id: job._id,
  status: "running",
  workerToken: job.workerToken,
});

// Worker ownership filter
const ownershipFilter = (job) => ({
  _id: job._id,
  status: {
    $in: ["running", "cancelling"],
  },
  workerToken: job.workerToken,
});

// Check whether search is active
const isJobActive = async (job) => {
  return Boolean(
    await FreeSearchJob.exists(jobFilter(job))
  );
};

// Update running job
const updateJob = async (job, updates) => {
  return FreeSearchJob.updateOne(
    jobFilter(job),
    {
      $set: {
        ...updates,
        lastHeartbeatAt: new Date(),
      },
    }
  );
};

// Finalize cancellation
const finalizeCancellation = async (job) => {
  return FreeSearchJob.updateOne(
    {
      _id: job._id,
      status: "cancelling",
      workerToken: job.workerToken,
    },
    {
      $set: {
        status: "cancelled",
        completedAt: new Date(),
        currentBusiness: "",
        workerToken: null,
      },
    }
  );
};

// Generate unique business key
const getBusinessKey = (business) => {
  const identity =
    business.wikidataId ||
    business.id ||
    business.website ||
    business.name;

  return crypto
    .createHash("sha256")
    .update(
      `${business.source || "unknown"}:${identity}`
    )
    .digest("hex");
};

// Claim next pending job
const claimNextJob = async () => {
  const workerToken = crypto.randomUUID();

  return FreeSearchJob.findOneAndUpdate(
    { status: "pending" },
    {
      $set: {
        status: "running",
        workerToken,
        startedAt: new Date(),
        lastHeartbeatAt: new Date(),
        progress: 0,
        errorMessage: null,
      },
    },
    {
      sort: { createdAt: 1 },
      returnDocument: "after",
    }
  ).select("+workerToken");
};

// Recover interrupted jobs
const recoverStaleJobs = async () => {
  const staleBefore = new Date(
    Date.now() - STALE_TIMEOUT
  );

  await FreeSearchJob.updateMany(
    {
      status: "running",
      lastHeartbeatAt: { $lt: staleBefore },
    },
    {
      $set: {
        status: "failed",
        errorMessage:
          "Search interrupted. Please start a new search.",
        completedAt: new Date(),
        currentBusiness: "",
        workerToken: null,
      },
    }
  );

  await FreeSearchJob.updateMany(
    {
      status: "cancelling",
      lastHeartbeatAt: { $lt: staleBefore },
    },
    {
      $set: {
        status: "cancelled",
        completedAt: new Date(),
        currentBusiness: "",
        workerToken: null,
      },
    }
  );
};

// Process background search
const processJob = async (job) => {
  const heartbeat = setInterval(() => {
    FreeSearchJob.updateOne(
      ownershipFilter(job),
      {
        $set: {
          lastHeartbeatAt: new Date(),
        },
      }
    ).catch((error) => {
      console.error(
        "[Free Search Heartbeat]",
        error.message
      );
    });
  }, HEARTBEAT_INTERVAL);

  try {
    console.log(
      "[Free Search Worker] Started:",
      String(job._id)
    );

    if (!(await isJobActive(job))) return;

    // Discover businesses without paid APIs
    const discovery =
      await discoverFreeSearchBusinesses({
        country: job.country,
        city: job.city,
        niche: job.niche,
        userId: job.user,
        limit: job.requestedLeads,
      });

    if (!(await isJobActive(job))) return;

    if (!discovery.success) {
      throw new Error(
        discovery.message ||
          "Business discovery failed."
      );
    }

    const businesses = discovery.businesses;
    const total = businesses.length;

    let inspected = 0;
    let whatsappLeads = 0;
    let chatbotLeads = 0;
    let failedInspections = 0;
    let incompleteInspections = 0;

    await updateJob(job, {
      totalBusinesses: total,
      progress: total ? 5 : 100,
    });

    // Inspect businesses in small batches
    for (
      let index = 0;
      index < total;
      index += CONCURRENCY
    ) {
      if (!(await isJobActive(job))) return;

      const batch = businesses.slice(
        index,
        index + CONCURRENCY
      );

      const batchUpdate = await updateJob(job, {
        currentBusiness: batch
          .map((business) => business.name)
          .join(", ")
          .slice(0, 300),
      });

      if (!batchUpdate.matchedCount) return;

      // Wait for all current inspections to settle
      const settledResults = await Promise.allSettled(
        batch.map(async (business) => {
          if (!(await isJobActive(job))) {
            return null;
          }

          return {
            business,
            result: await inspectBusiness(business),
          };
        })
      );

      // Do not start saving another result
      // if cancellation has been requested
      if (!(await isJobActive(job))) return;

      for (const settled of settledResults) {
        if (!(await isJobActive(job))) return;

        if (settled.status === "rejected") {
          throw settled.reason;
        }

        if (!settled.value) continue;

        const { business, result } = settled.value;

        if (
          !["Manual", "Wikidata"].includes(
            result.source
          )
        ) {
          throw new Error(
            "Unsupported business source."
          );
        }

        const businessKey =
          getBusinessKey(business);

        const {
          _id,
          id,
          user,
          searchJob,
          createdAt,
          updatedAt,
          __v,
          ...leadData
        } = result;

        if (!(await isJobActive(job))) return;

        // Save inspected business
        await FreeSearchResult.updateOne(
          {
            searchJob: job._id,
            user: job.user,
            businessKey,
          },
          {
            $set: {
              ...leadData,

              searchJob: job._id,
              user: job.user,
              businessKey,

              country: job.country,
              city: job.city,
              niche: job.niche,

              evidence: {
                businessPhones:
                  result.businessPhones || [],

                businessAddresses:
                  result.businessAddresses || [],

                businessLocations:
                  result.businessLocations || [],

                phoneSource:
                  result.phoneSource || null,

                addressSource:
                  result.addressSource || null,

                locationSource:
                  result.locationSource || null,

                whatsappSource:
                  result.whatsappSource || null,

                whatsappType:
                  result.whatsappType || "unknown",

                whatsappOperationClaim:
                  result.whatsappOperationClaim ||
                  "unknown",

                whatsappClaimExcerpt:
                  result.whatsappClaimExcerpt || null,

                contactVerified: false,
                whatsappTypeVerified: false,
                identityVerified: false,
              },
            },
          },
          {
            upsert: true,
            runValidators: true,
          }
        );

        inspected += 1;

        if (result.whatsappFound === true) {
          whatsappLeads += 1;
        }

        if (result.chatbotFound === true) {
          chatbotLeads += 1;
        }

        if (result.inspectionStatus === "Failed") {
          failedInspections += 1;
        }

        if (result.inspectionStatus !== "Completed") {
          incompleteInspections += 1;
        }

        // Keep counters consistent even if
        // cancellation occurred during the write
        await FreeSearchJob.updateOne(
          ownershipFilter(job),
          {
            $set: {
              inspectedBusinesses: inspected,
              whatsappLeads,
              chatbotLeads,
              failedInspections,

              progress: Math.min(
                99,
                Math.round(
                  5 + (inspected / total) * 95
                )
              ),

              lastHeartbeatAt: new Date(),
            },
          }
        );
      }
    }

    // Complete only if job is still running
    const completed = await updateJob(job, {
      status:
        incompleteInspections > 0 ||
        discovery.partial
          ? "partial"
          : "completed",

      progress: 100,
      currentBusiness: "",
      completedAt: new Date(),
      workerToken: null,
    });

    if (completed.matchedCount) {
      console.log(
        "[Free Search Worker] Finished:",
        {
          jobId: String(job._id),
          total,
          inspected,
          whatsappLeads,
          chatbotLeads,
          failedInspections,
        }
      );
    }

  } catch (error) {
    console.error(
      "[Free Search Worker Error]",
      error.message
    );

    await updateJob(job, {
      status: "failed",
      errorMessage:
        "Search could not be completed. Please try again.",
      currentBusiness: "",
      completedAt: new Date(),
      workerToken: null,
    });

  } finally {
    clearInterval(heartbeat);

    // Final cancellation happens after
    // current operations have settled
    const cancelled =
      await finalizeCancellation(job);

    if (cancelled.modifiedCount) {
      console.log(
        "[Free Search Worker] Cancelled:",
        String(job._id)
      );
    }
  }
};

// Background queue polling
const poll = async () => {
  if (!enabled || busy) return;

  busy = true;

  try {
    await recoverStaleJobs();

    const job = await claimNextJob();

    if (job) {
      await processJob(job);
    }

  } catch (error) {
    console.error(
      "[Free Search Worker Poll]",
      error.message
    );

  } finally {
    busy = false;
  }
};

// Start independent free worker
const startFreeSearchWorker = async () => {
  if (enabled) return true;

  if (
    process.env.FREE_SEARCH_WORKER_ENABLED !== "true"
  ) {
    console.log("[Free Search Worker] Disabled");
    return false;
  }

  await FreeSearchJob.init();
  await FreeSearchResult.init();

  // Verify database indexes before activation
  await FreeSearchJob.createIndexes();
  await FreeSearchResult.createIndexes();

  enabled = true;

  timer = setInterval(
    poll,
    POLL_INTERVAL
  );

  console.log("[Free Search Worker] Ready");

  void poll();

  return true;
};

// Stop accepting new jobs
const stopFreeSearchWorker = () => {
  enabled = false;

  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  console.log("[Free Search Worker] Stopped");
};

// Worker status
const getFreeSearchWorkerStatus = () => ({
  enabled,
  busy,
  concurrency: CONCURRENCY,
  maxLeads: 50,
});

module.exports = {
  startFreeSearchWorker,
  stopFreeSearchWorker,
  getFreeSearchWorkerStatus,
};

