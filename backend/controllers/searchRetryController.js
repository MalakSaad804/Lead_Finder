const Search = require("../models/Search");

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

    if (
      !["failed", "cancelled", "paused"].includes(
        previousJob.status
      )
    ) {
      return res.status(409).json({
        success: false,
        message: "This search job cannot be retried.",
      });
    }

    if (
      previousJob.retryCount >=
      previousJob.maxRetries
    ) {
      return res.status(429).json({
        success: false,
        message: "Maximum retry limit reached.",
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

    const validatedData = await validateSearchJob({
      country: previousJob.country,
      niche: previousJob.niche,
      cityIds: previousJob.cityIds,
      allCities: false,
      admin1: previousJob.admin1 || "",
      requestedLeads: previousJob.requestedLeads,
      filters: previousJob.filters || {},
    });

    const searchJob = await Search.create({
      ...validatedData,
      user: req.user.id,
      status: "pending",
      progress: 0,
      retryCount: (previousJob.retryCount || 0) + 1,
      maxRetries: previousJob.maxRetries ?? 3,
    });

    return res.status(201).json({
      success: true,
      message: "Search retry created successfully.",
      searchJob,
    });

  } catch (error) {
    return res.status(
      error.statusCode === 400 ? 400 : 500
    ).json({
      success: false,
      message:
        error.statusCode === 400
          ? error.message
          : "Unable to retry search.",
    });
  }
};

module.exports = {
  retrySearchJob,
};
