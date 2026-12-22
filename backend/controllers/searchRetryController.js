
const Search = require("../models/Search");

const config = require("../config/searchConfig");
const { getWorkerAvailability } = require("../services/searchWorkerState");

const {
  validateSearchJob,
} = require("../services/searchValidationService");

const {
  getDailyUsage,
} = require("../services/dailyUsageService");

const retrySearchJob = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search job ID.",
      });
    }

    const availability = getWorkerAvailability();
    if (!availability.ready) return res.status(503).json({ success: false, message: availability.reason });

    const previousJob = await Search.findOne({
      _id: id,
      user: req.user.id,
    }).lean();

    if (!previousJob) {
      return res.status(404).json({
        success: false,
        message: "Search job not found.",
      });
    }

    const resumableStatuses = [
      "failed",
      "cancelled",
      "paused",
    ];

    if (!resumableStatuses.includes(previousJob.status)) {
      return res.status(409).json({
        success: false,
        message: "This search job cannot be resumed.",
      });
    }

    if (
      previousJob.retryCount >= previousJob.maxRetries
    ) {
      return res.status(429).json({
        success: false,
        message: "Maximum retry limit reached.",
      });
    }

    if (
      previousJob.apiRequests >=
      config.MAX_API_REQUESTS_PER_JOB
    ) {
      return res.status(429).json({
        success: false,
        message: "Job API request budget exhausted.",
      });
    }


    if (
      previousJob.totalLeads >=
      previousJob.requestedLeads
    ) {
      return res.status(409).json({
        success: false,
        message: "Requested lead target already reached.",
      });
    }

    const usage = await getDailyUsage(req.user.id);

    if (
      usage.remainingApiRequests <= 0 ||
      usage.remainingLeads <= 0
    ) {
      return res.status(429).json({
        success: false,
        message: "Daily search limit reached.",
      });
    }

    // Revalidate existing market and selected cities
    await validateSearchJob({
      country: previousJob.country,
      niche: previousJob.niche,
      cityIds: previousJob.cityIds,
      allCities: false,
      admin1: previousJob.admin1 || "",
      requestedLeads: previousJob.requestedLeads,
      filters: previousJob.filters || {},
    });

    // Resume existing job without resetting progress
    const searchJob = await Search.findOneAndUpdate(
      {
        _id: id,
        user: req.user.id,
        status: previousJob.status,
        retryCount: previousJob.retryCount,

        $expr: {
          $lt: ["$retryCount", "$maxRetries"],
        },

        apiRequests: {
          $lt: config.MAX_API_REQUESTS_PER_JOB,
        },
      },
      {
        $set: {
          status: "pending",
          workerToken: null,
          currentCity: "",
          errorMessage: null,
          shortfallReason: null,
          pausedAt: null,
          completedAt: null,
          lastHeartbeatAt: null,
        },

        $inc: {
          retryCount: 1,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!searchJob) {
      return res.status(409).json({
        success: false,
        message: "Search job state has changed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Search job queued for resume.",
      searchJob,
    });

  } catch (error) {
    console.error(
      "Resume Search Error:",
      error.message
    );

    const statusCode = [400, 403, 404, 409, 429]
      .includes(error.statusCode)
      ? error.statusCode
      : 500;

    return res.status(statusCode).json({
      success: false,
      message:
        statusCode === 500
          ? "Unable to resume search."
          : error.message,
    });
  }
};

module.exports = {
  retrySearchJob,
};
