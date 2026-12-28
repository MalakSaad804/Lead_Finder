
const crypto = require("crypto");

const FreeSearchJob = require("../models/FreeSearchJob");
const FreeSearchResult = require("../models/FreeSearchResult");

const {
  discoverFreeSearchBusinesses,
} = require("./freeSearchDiscoveryService");

const {
  inspectBusiness,
} = require("./freeLeadInspectionService");

// ========================================
// WORKER CONFIGURATION
// ========================================

const { nearbyCities, countryInfo } = require("./nearbyCityService");
const CONCURRENCY = 2;
const POLL_INTERVAL = 3000;
const HEARTBEAT_INTERVAL = 10000;
const STALE_TIMEOUT = 120000;

const SUPPORTED_SOURCES = [
  "Manual",
  "Wikidata",
  "Web Search",
];

const ACCEPTED_LOCATION_STATUSES = [
  "city_evidence_found",
  "city_title_match",
];

let timer = null;
let busy = false;
let enabled = false;

// ========================================
// JOB OWNERSHIP
// ========================================

const jobFilter = (job) => ({
  _id: job._id,
  status: "running",
  workerToken: job.workerToken,
});

const ownershipFilter = (job) => ({
  _id: job._id,

  status: {
    $in: ["running", "cancelling"],
  },

  workerToken: job.workerToken,
});

const isJobActive = async (job) =>
  Boolean(
    await FreeSearchJob.exists(jobFilter(job))
  );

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

// ========================================
// CANCELLATION
// ========================================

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

// ========================================
// UNIQUE BUSINESS KEY
// ========================================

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

// ========================================
// BUSINESS RESULT VALIDATION
// ========================================

const validateResult = (result) => {
  if (!result) {
    return {
      accepted: false,
      reason: "Inspection result unavailable.",
    };
  }

  if (!SUPPORTED_SOURCES.includes(result.source)) {
    return {
      accepted: false,
      reason: "Unsupported business source.",
    };
  }

  if (
    result.businessValidationStatus === "rejected" ||
    result.locationEvidenceStatus === "city_mismatch"
  ) {
    return {
      accepted: false,

      reason:
        result.businessValidationReason ||
        "Business location validation failed.",
    };
  }

  if (
    !["Completed", "Partial"].includes(
      result.inspectionStatus
    )
  ) {
    return {
      accepted: false,

      reason:
        result.inspectionError ||
        "Website inspection failed or was skipped.",
    };
  }

  if (!result.name || !result.website) {
    return {
      accepted: false,
      reason: "Business information incomplete.",
    };
  }

  // Accept address or inspected-title city evidence
  if (
    result.source === "Web Search" &&
    !ACCEPTED_LOCATION_STATUSES.includes(
      result.locationEvidenceStatus
    )
  ) {
    return {
      accepted: false,

      reason:
        result.businessValidationReason ||
        "Insufficient location evidence.",
    };
  }

  return {
    accepted: true,

    addressMatched:
      result.locationEvidenceStatus ===
      "city_evidence_found",

    titleMatched:
      result.locationEvidenceStatus ===
      "city_title_match",

    reason: null,
  };
};

// ========================================
// CLAIM NEXT JOB
// ========================================

const claimNextJob = async () => {
  const workerToken = crypto.randomUUID();

  return FreeSearchJob.findOneAndUpdate(
    {
      status: "pending",
    },
    {
      $set: {
        status: "running",
        workerToken,

        startedAt: new Date(),
        lastHeartbeatAt: new Date(),

        progress: 0,
        totalBusinesses: 0,
        inspectedBusinesses: 0,

        whatsappLeads: 0,
        chatbotLeads: 0,
        failedInspections: 0,

        currentBusiness: "",
        errorMessage: null,
      },
    },
    {
      sort: {
        createdAt: 1,
      },

      returnDocument: "after",
    }
  ).select("+workerToken");
};

// ========================================
// RECOVER INTERRUPTED JOBS
// ========================================

const recoverStaleJobs = async () => {
  const staleBefore = new Date(
    Date.now() - STALE_TIMEOUT
  );

  await FreeSearchJob.updateMany(
    {
      status: "running",

      lastHeartbeatAt: {
        $lt: staleBefore,
      },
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

      lastHeartbeatAt: {
        $lt: staleBefore,
      },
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

// ========================================
// SAVE ACCEPTED BUSINESS
// ========================================

const saveBusinessResult = async (
  job,
  business,
  result
) => {
  const businessKey = getBusinessKey(business);

  const addressMatched =
    result.locationEvidenceStatus ===
    "city_evidence_found";

  if (!(await isJobActive(job))) {
    return false;
  }

  await FreeSearchResult.updateOne(
    {
      searchJob: job._id,
      user: job.user,
      businessKey,
    },
    {
      $set: {
        searchJob: job._id,
        user: job.user,
        businessKey,

        name: result.name,

        country: job.country,
        city: business.city || job.city,
        niche: job.niche,

        source: result.source,

        sourceUrl:
          result.sourceUrl ||
          result.website ||
          "",

        wikidataId:
          result.wikidataId || null,

        website:
          result.website || "",

        phone:
          result.phone || "",

        email: result.email || "",
        emailSource: result.emailSource || null,
        businessEmails: result.businessEmails || [],
        chatbotEvidenceUrl: result.chatbotEvidenceUrl || null,

        address:
          result.address || "",

        latitude:
          addressMatched
            ? result.latitude ?? null
            : null,

        longitude:
          addressMatched
            ? result.longitude ?? null
            : null,

        // Published WhatsApp information
        whatsappFound:
          result.whatsappFound ?? null,

        whatsappNumber:
          result.whatsappNumber || null,

        whatsappLink:
          result.whatsappLink || null,

        whatsappEvidenceUrl:
          result.whatsappEvidenceUrl || null,

        whatsappContacts:
          result.whatsappContacts || [],

        whatsappVerified: false,

        // Chatbot information
        chatbotFound:
          result.chatbotFound ?? null,

        chatbotName:
          result.chatbotName || null,

        chatWidgetStatus:
          result.chatWidgetStatus || "unknown",

        chatWidgets:
          result.chatWidgets || [],

        // Lead qualification
        leadScore:
          result.leadScore ?? null,

        leadCategory:
          result.leadCategory || null,

        inspectionStatus:
          result.inspectionStatus,

        inspectionError:
          result.inspectionError || null,

        inspectedAt:
          result.inspectedAt || new Date(),

        // Preserve supporting evidence
        evidence: {
          businessPhones:
            result.businessPhones || [],

          businessAddresses:
            result.businessAddresses || [],

          businessLocations:
            addressMatched
              ? result.businessLocations || []
              : [],

          phoneSource:
            result.phoneSource || null,

          addressSource:
            result.addressSource || null,

          locationSource:
            addressMatched
              ? result.locationSource || null
              : null,

          whatsappSource:
            result.whatsappSource || null,

          whatsappType:
            result.whatsappType || "unknown",

          whatsappOperationClaim:
            result.whatsappOperationClaim ||
            "unknown",

          whatsappClaimExcerpt:
            result.whatsappClaimExcerpt || null,

          // Business validation evidence
          businessValidationStatus:
            result.businessValidationStatus ||
            "unconfirmed",

          businessValidationReason:
            result.businessValidationReason ||
            null,

          // Location evidence
          locationEvidenceStatus:
            result.locationEvidenceStatus ||
            "city_unconfirmed",

          locationEvidenceType:
            result.locationEvidenceType ||
            "none",

          locationEvidenceText:
            result.locationEvidenceText ||
            null,

          locationEvidenceUrl:
            result.locationEvidenceUrl ||
            null,

          // Discovery evidence
          discoveryTitle:
            result.discoveryTitle || null,

          discoveryRelevanceScore:
            result.discoveryRelevanceScore ??
            null,

          discoveryCityEvidence:
            result.discoveryCityEvidence ||
            null,

          discoveryNicheEvidence:
            result.discoveryNicheEvidence ||
            null,

          // Never claim independent verification
          contactVerified: false,
          whatsappTypeVerified: false,
          identityVerified: false,
          locationVerified: false,
        },
      },
    },
    {
      upsert: true,
      runValidators: true,
    }
  );

  return true;
};

// ========================================
// PROCESS BACKGROUND SEARCH
// ========================================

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

    // Discover businesses for one city at a time.
    const mode = countryInfo(job.country) ? (job.locationMode || "exact") : "exact";
    const budget = Math.min(50, Math.max(1, Number(job.requestedLeads) || 10));
    const searchedCities = [];
    const acceptedDomains = new Set();
    const attempted = new Set();
    const domain = b => { try { return new URL(b.website).hostname.toLowerCase().replace(/^www\./,""); } catch { return ""; } };
    let discoveryPartial = false;
    let total = 0;
    let coverageNote = "";
    const discoveryWarnings = [];
    let webBudget = 6;
    let webBlocked = false;
    let exactOffset = 0;
    async function discoverCity(city, count, maxSearchRequests=2, webOnly=false) {
      if (!(await isJobActive(job))) return null;
      if (!searchedCities.includes(city)) searchedCities.push(city);
      const requestCap = webBlocked ? 0 : Math.min(webBudget,maxSearchRequests);
      const queryOffset = webOnly ? exactOffset : 0;
      const excludedDomains = [
        ...acceptedDomains,
        ...[...attempted].filter(x=>x.endsWith("|"+city)).map(x=>x.split("|")[0])
      ];
      await updateJob(job,{searchedCities:[...searchedCities],coverageNote:"Searching "+city});
      const discovery =
      await discoverFreeSearchBusinesses({
        country: job.country,
        city,
        niche: job.niche,
        userId: job.user,
        limit: count,
        maxSearchRequests: requestCap,
        queryOffset,
        excludedDomains,
        webOnly,
        preferWhatsApp: job.preferWhatsApp === true,
      });

    if (!(await isJobActive(job))) return;

      const used = Math.min(requestCap, Math.max(0, Number(discovery.webRequests) || 0));
      webBudget -= used;
      webBlocked ||= discovery.webBlocked === true;
      if (city === job.city) exactOffset += used;
      discoveryPartial ||= discovery.partial || !discovery.success;
      if (discovery.webWarning) discoveryWarnings.push(discovery.webWarning);
      console.log("[Search City Coverage]",{city,candidates:discovery.businesses?.length||0,webCandidates:discovery.webBusinesses||0,requested:count});
      if (!discovery.success && mode === "exact" && !webOnly) throw new Error(discovery.message || "Business discovery failed.");
      return (Array.isArray(discovery.businesses) ? discovery.businesses : [])
        .map(b=>({...b,city,country:job.country}));
    }

    let inspected = 0;
    let accepted = 0;
    let rejected = 0;

    let addressMatched = 0;
    let titleMatched = 0;
    let unconfirmed = 0;

    let whatsappLeads = 0;
    let chatbotLeads = 0;

    let failedInspections = 0;
    let incompleteInspections = 0;

    const discoveryUpdate = await updateJob(job, {
      totalBusinesses: 0,
      progress: 5,
    });

    if (!discoveryUpdate.matchedCount) return;

    // Update counters consistently
    const updateCounters = async () => {
      return FreeSearchJob.updateOne(
        ownershipFilter(job),
        {
          $set: {
            totalBusinesses: accepted,
            inspectedBusinesses: inspected,

            whatsappLeads,
            chatbotLeads,
            failedInspections,

            progress: Math.min(99,Math.round(5+(inspected/budget)*94)),

            lastHeartbeatAt: new Date(),
          },
        }
      );
    };

    async function inspectStage(input, cap) {
      const businesses = input.filter(b=>{
        const host=domain(b);
        const key=host+"|"+b.city;
        return host && !acceptedDomains.has(host) && !attempted.has(key);
      }).slice(0,Math.min(cap,budget-inspected));

      total += businesses.length;
      for (const b of businesses) attempted.add(domain(b)+"|"+b.city);
      for (let index=0;index<businesses.length;index+=CONCURRENCY) {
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

      const settledResults =
        await Promise.allSettled(
          batch.map(async (business) => {
            if (!(await isJobActive(job))) {
              return null;
            }

            return {
              business,

              result: await inspectBusiness(
                business
              ),
            };
          })
        );

      if (!(await isJobActive(job))) return;

      for (const settled of settledResults) {
        if (!(await isJobActive(job))) return;

        // Continue if one website fails
        if (settled.status === "rejected") {
          inspected += 1;
          rejected += 1;
          failedInspections += 1;
          incompleteInspections += 1;

          console.error(
            "[Business Inspection Failed]",
            settled.reason?.message ||
            "Unknown inspection error"
          );

          await updateCounters();

          continue;
        }

        if (!settled.value) continue;

        const {
          business,
          result,
        } = settled.value;

        const validation = validateResult(result);

        if (!validation.accepted) {
          inspected += 1;
          rejected += 1;
          incompleteInspections += 1;

          if (
            !result ||
            result.inspectionStatus === "Failed"
          ) {
            failedInspections += 1;
          }

          console.log(
            "[Free Search Rejected]",
            {
              name: business.name,

              location:
                result?.locationEvidenceStatus,

              reason:
                validation.reason,
            }
          );

          await updateCounters();

          continue;
        }

        // Save accepted business
        const saved = await saveBusinessResult(
          job,
          business,
          result
        );

        if (!saved) return;

        inspected += 1;
        accepted += 1;
        acceptedDomains.add(domain(business));

        if (validation.addressMatched) {
          addressMatched += 1;

        } else if (validation.titleMatched) {
          titleMatched += 1;

        } else {
          unconfirmed += 1;
        }

        // Count published contacts, not verified contacts
        if (result.whatsappFound === true) {
          whatsappLeads += 1;
        }

        if (result.chatbotFound === true) {
          chatbotLeads += 1;
        }

        if (
          result.inspectionStatus !== "Completed"
        ) {
          incompleteInspections += 1;
        }

        console.log(
          "[Free Search Accepted]",
          {
            name: result.name,

            location:
              result.locationEvidenceStatus,

            evidenceType:
              result.locationEvidenceType,

            whatsappFound:
              result.whatsappFound,

            chatbotFound:
              result.chatbotFound,
          }
        );

        await updateCounters();
      }
    }

    return true;
    }

    const exact = await discoverCity(job.city,budget);

    if (!exact || !(await isJobActive(job))) return;

    const first = mode === "exact"
      ? budget
      : Math.max(1,Math.ceil(budget/2));

    if (!(await inspectStage(exact,first))) return;

    const goal = Math.min(3,budget);

    const insufficient = job.preferWhatsApp
      ? whatsappLeads < goal
      : accepted < goal;

    if (mode !== "exact" && inspected < budget &&
        (mode === "nearby" || insufficient)) {

      if (!(await isJobActive(job))) return;

      await updateJob(job,{
        coverageNote:"Resolving nearby cities..."
      });

      const nearby = await nearbyCities(job.country,job.city);
      coverageNote = nearby.note;

      if (!(await isJobActive(job))) return;

      for (let i=0;i<nearby.cities.length && inspected<budget;i++) {

        if (!(await isJobActive(job))) return;

        const count = Math.max(
          1,
          Math.ceil((budget-inspected)/(nearby.cities.length-i))
        );

        const candidates = await discoverCity(nearby.cities[i],count,2);

        if (!candidates || !(await isJobActive(job))) return;
        if (!(await inspectStage(candidates,count))) return;
      }
    }

    if (inspected<budget && !(await inspectStage(exact,budget-inspected))) return;
    if (!(await isJobActive(job))) return;

    while (inspected < budget && webBudget > 0 && !webBlocked && exactOffset < 6) {
      const before = webBudget;
      const extra = await discoverCity(job.city, budget-inspected, Math.min(2,webBudget), true);

      if (!extra || !(await isJobActive(job))) return;
      if (!(await inspectStage(extra,budget-inspected))) return;
      if (before === webBudget) break;
    }

    // Mark search as partial when some
    // candidates could not be accepted
    const finalStatus =
      incompleteInspections > 0 ||
      discoveryPartial ||
      rejected > 0
        ? "partial"
        : "completed";

    const completed = await updateJob(job, {
      status: finalStatus,
      coverageNote: [coverageNote,"Web queries: "+(6-webBudget)+" of 6 maximum.",...new Set(discoveryWarnings),inspected<budget ? "Available candidate inspections: "+inspected+" of "+budget+" maximum." : ""].filter(Boolean).join(" "),
      searchedCities,

      progress: 100,

      totalBusinesses: accepted,
      inspectedBusinesses: inspected,

      whatsappLeads,
      chatbotLeads,
      failedInspections,

      currentBusiness: "",

      errorMessage:
        accepted === 0
          ? "No suitable business websites passed validation."
          : null,

      completedAt: new Date(),
      workerToken: null,
    });

    if (completed.matchedCount) {
      console.log(
        "[Free Search Worker] Finished:",
        {
          jobId: String(job._id),

          discovered: total,
          inspected,
          accepted,
          rejected,

          addressMatched,
          titleMatched,
          unconfirmed,

          whatsappLeads,
          chatbotLeads,
          failedInspections,

          status: finalStatus,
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

// ========================================
// BACKGROUND QUEUE POLLING
// ========================================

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

// ========================================
// START FREE SEARCH WORKER
// ========================================

const startFreeSearchWorker = async () => {
  if (enabled) return true;

  if (
    process.env.FREE_SEARCH_WORKER_ENABLED !==
    "true"
  ) {
    console.log(
      "[Free Search Worker] Disabled"
    );

    return false;
  }

  await FreeSearchJob.init();
  await FreeSearchResult.init();

  await FreeSearchJob.createIndexes();
  await FreeSearchResult.createIndexes();

  enabled = true;

  timer = setInterval(
    poll,
    POLL_INTERVAL
  );

  console.log(
    "[Free Search Worker] Ready"
  );

  void poll();

  return true;
};

// ========================================
// STOP FREE SEARCH WORKER
// ========================================

const stopFreeSearchWorker = () => {
  enabled = false;

  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  console.log(
    "[Free Search Worker] Stopped"
  );
};

// ========================================
// WORKER STATUS
// ========================================

const getFreeSearchWorkerStatus = () => ({
  enabled,
  busy,

  concurrency: CONCURRENCY,
  maxLeads: 50,
});

// ========================================
// EXPORTS
// ========================================

module.exports = {
  startFreeSearchWorker,
  stopFreeSearchWorker,
  getFreeSearchWorkerStatus,
};
