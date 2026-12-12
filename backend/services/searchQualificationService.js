const Search = require("../models/Search");
const SearchResult = require("../models/SearchResult");
const Lead = require("../models/Lead");
const ExportHistory = require("../models/ExportHistory");
const config = require("../config/searchConfig");

const {
  getGooglePlaceDetails,
} = require("./googlePlacesService");

const {
  inspectWebsite,
} = require("./websiteInspectorService");

const {
  qualifyLead,
} = require("./leadQualificationService");

const {
  consumeApiRequest,
  recordFailedRequest,
  recordWebsiteInspection,
  consumeLeadCapacity,
} = require("./dailyUsageService");

const processCandidate = async (job, candidate) => {
  // Verify Active Job and Reserve Request Budget
  const activeJob = await Search.findOneAndUpdate(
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
      $set: {
        lastHeartbeatAt: new Date(),
      },
    },
    { new: true }
  );

  if (!activeJob) {
    return {
      stopped: true,
      reason: "Job stopped or API budget reached.",
    };
  }

  // Reserve Daily API Capacity
  const usage = await consumeApiRequest(
    job.user,
    "details"
  );

  let business;

  try {
    business = await getGooglePlaceDetails(
      candidate.googlePlaceId
    );
  } catch (error) {
    await recordFailedRequest(
      job.user,
      usage.date
    ).catch(console.error);

    throw error;
  }

  // Check Cancellation
  if (!(await Search.exists({
    _id: job._id,
    status: "running",
  }))) {
    return { stopped: true };
  }

  // Inspect Business Website
  let inspection = null;

  if (
    business.website &&
    config.WEBSITE_INSPECTION_ENABLED
  ) {
    await recordWebsiteInspection(job.user);

    inspection = await inspectWebsite(
      business.website
    );
  }

  // Check Previous Export History
  const existingLeads = await Lead.find({
    user: job.user,
    googlePlaceId: candidate.googlePlaceId,
  }).select("_id").lean();

  const leadIds = existingLeads.map(
    (lead) => lead._id
  );

  const previouslyExported =
    leadIds.length > 0
      ? Boolean(
          await ExportHistory.exists({
            user: job.user,
            leadIds: { $in: leadIds },
          })
        )
      : false;

  // Apply Qualification Rules
  const qualification = qualifyLead({
    business,
    inspection,
    filters: job.filters || {},
    previouslyExported,
  });

  // Check Job Status Again
  if (!(await Search.exists({
    _id: job._id,
    status: "running",
  }))) {
    return { stopped: true };
  }

  // Return Qualification for Worker Processing
  return {
    stopped: false,
    qualified: qualification.qualified,
    rejectionReasons: qualification.rejectionReasons,
    qualification,
  };
};

module.exports = {
  processCandidate,
};

