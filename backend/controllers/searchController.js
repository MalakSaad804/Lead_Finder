const Search = require("../models/Search");
const { getWorkerAvailability } = require("../services/searchWorkerState");
const { getDailyUsage, recordSearchJob } = require("../services/dailyUsageService");

const getAvailability = (req, res) => res.json({ success: true, data: getWorkerAvailability() });

const {
  validateSearchJob,
} = require("../services/searchValidationService");

// Validate MongoDB Object ID
const validId = (id) =>
  typeof id === "string" &&
  /^[a-fA-F0-9]{24}$/.test(id);

// Create Validated Search Job
const createSearchJob = async (req, res) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login again.",
      });
    }

    // Validate Request Body
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid search request.",
      });
    }

    const availability = getWorkerAvailability();
    if (!availability.ready) return res.status(503).json({ success: false, message: availability.reason });

    const usage = await getDailyUsage(userId);
    if (usage.remainingApiRequests <= 0 || usage.remainingLeads <= 0) {
      return res.status(429).json({ success: false, message: "Daily search limit reached." });
    }

    // Validate Search Filters
    const validatedData = await validateSearchJob(
      req.body
    );

    // Create Search Job
    const searchJob = await Search.create({
      ...validatedData,

      user: userId,

      status: "pending",

      progress: 0,

      totalLeads: 0,

      processedCities: 0,

      apiRequests: 0,
    });

    await recordSearchJob(userId).catch(error => console.error("Job usage tracking:", error.message));
    return res.status(201).json({
      success: true,

      message: "Search Job Created Successfully!",

      searchJob,
    });

  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }

    console.error(
      "Create Search Job Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to create search job.",
    });
  }
};

// Get User Search Jobs
const getSearchJobs = async (req, res) => {
  try {
    const searchJobs = await Search.find({
      user: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,

      count: searchJobs.length,

      searchJobs,
    });

  } catch (error) {
    console.error(
      "Get Search Jobs Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search jobs.",
    });
  }
};

// Get Individual Search Job
const getSearchJob = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search job ID.",
      });
    }

    const searchJob = await Search.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();

    if (!searchJob) {
      return res.status(404).json({
        success: false,
        message: "Search Job Not Found.",
      });
    }

    return res.status(200).json({
      success: true,
      searchJob,
    });

  } catch (error) {
    console.error(
      "Get Search Job Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search job.",
    });
  }
};

// Block Client-Side Progress Updates
const updateSearchJobProgress = async (req, res) => {
  return res.status(403).json({
    success: false,

    message:
      "Search progress can only be updated by the background worker.",
  });
};

// Cancel Search Job
const cancelSearchJob = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search job ID.",
      });
    }

    const searchJob = await Search.findOneAndUpdate(
      {
        _id: req.params.id,

        user: req.user.id,

        status: {
          $in: ["pending", "running", "paused"],
        },
      },
      {
        $set: {
          status: "cancelled",
          workerToken: null,
          currentCity: "",
          completedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!searchJob) {
      const existingJob = await Search.findOne({
        _id: req.params.id,
        user: req.user.id,
      }).select("status");

      if (!existingJob) {
        return res.status(404).json({
          success: false,
          message: "Search Job Not Found.",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          `Search job is already ${existingJob.status}.`,
      });
    }

    return res.status(200).json({
      success: true,

      message: "Search Job Cancelled Successfully!",

      searchJob,
    });

  } catch (error) {
    console.error(
      "Cancel Search Job Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to cancel search job.",
    });
  }
};

module.exports = {
  createSearchJob,
  getAvailability,
  getSearchJobs,
  getSearchJob,
  updateSearchJobProgress,
  cancelSearchJob,
};
