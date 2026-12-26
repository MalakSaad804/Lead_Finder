const mongoose = require("mongoose");

const FreeSearchJob = require("../models/FreeSearchJob");
const FreeSearchResult = require("../models/FreeSearchResult");

const {
  getFreeSearchWorkerStatus,
} = require("../services/freeSearchWorkerService");

const getUserId = (req) =>
  req.user?._id || req.user?.id;

const activeStatuses = [
  "pending",
  "running",
  "cancelling",
];

const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.trim().length <= 150;

// ========================================
// Worker Availability
// ========================================

const getAvailability = async (req, res) => {
  const worker = getFreeSearchWorkerStatus();

  res.set("Cache-Control", "no-store");

  return res.json({
    success: true,
    ready: worker.enabled,
    maxLeads: 50,
    defaultLeads: 10,
    concurrency: worker.concurrency,
    reason: worker.enabled
      ? null
      : "Free background worker is disabled.",
  });
};

// ========================================
// Start Background Search
// ========================================

const startFreeSearch = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!getFreeSearchWorkerStatus().enabled) {
      return res.status(503).json({
        success: false,
        message: "Free background worker is unavailable.",
      });
    }

    const {
      country,
      city,
      niche,
      requestedLeads,
      preferWhatsApp,
      locationMode = "exact",
      limit: legacyLimit,
    } = req.body || {};

    // Support both new and existing frontend requests
    const limit =
      requestedLeads !== undefined
        ? requestedLeads
        : legacyLimit !== undefined
          ? legacyLimit
          : 10;

    if (
      !validText(country) ||
      !validText(city) ||
      !validText(niche)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Valid country, city and niche are required.",
      });
    }

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Lead limit must be between 1 and 50.",
      });
    }

    if (!["exact","nearby","smart"].includes(locationMode)) {
      return res.status(400).json({
        success:false,
        message:"Invalid search coverage for this country."
      });
    }

    const existingJob = await FreeSearchJob.findOne({
      user: userId,
      status: { $in: activeStatuses },
    }).select("_id status");

    if (existingJob) {
      return res.status(409).json({
        success: false,
        message: "A search is already active.",
        jobId: existingJob._id,
        status: existingJob.status,
      });
    }

    const job = await FreeSearchJob.create({
      user: userId,
      country: country.trim(),
      city: city.trim(),
      niche: niche.trim(),
      requestedLeads: limit,
      preferWhatsApp: preferWhatsApp === true,
      locationMode,
      status: "pending",
    });

    const response = job.toObject();

    delete response.workerToken;

    res.set("Cache-Control", "no-store");

    return res.status(202).json({
      success: true,
      message: "Free background search started.",
      job: response,
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A search is already active.",
      });
    }

    console.error(
      "[Start Free Search]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to start free search.",
    });
  }
};

// ========================================
// Get Search Progress and Results
// ========================================

const getFreeSearch = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search ID.",
      });
    }

    const job = await FreeSearchJob.findOne({
      _id: id,
      user: userId,
    })
      .select("-workerToken")
      .lean();

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Search not found.",
      });
    }

    const results = await FreeSearchResult.find({
      searchJob: id,
      user: userId,
    })
      .sort({ createdAt: 1 })
      .limit(50)
      .lean();

    const leads = results.map((result) => {
      const { evidence, ...lead } = result;

      return {
        ...(evidence || {}),
        ...lead,
      };
    });

    res.set("Cache-Control", "no-store");

    return res.json({
      success: true,
      job,
      total: leads.length,
      leads,
    });

  } catch (error) {
    console.error(
      "[Get Free Search]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search.",
    });
  }
};

// ========================================
// Get Search History
// ========================================

const getFreeSearchHistory = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const jobs = await FreeSearchJob.find({
      user: userId,
    })
      .select("-workerToken")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.set("Cache-Control", "no-store");

    return res.json({
      success: true,
      jobs,
    });

  } catch (error) {
    console.error(
      "[Free Search History]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search history.",
    });
  }
};

// ========================================
// Safe Search Cancellation
// ========================================

const cancelFreeSearch = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search ID.",
      });
    }

    res.set("Cache-Control", "no-store");

    // Cancel pending search immediately
    const pendingJob =
      await FreeSearchJob.findOneAndUpdate(
        {
          _id: id,
          user: userId,
          status: "pending",
        },
        {
          $set: {
            status: "cancelled",
            completedAt: new Date(),
            currentBusiness: "",
            workerToken: null,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      ).select("-workerToken");

    if (pendingJob) {
      return res.json({
        success: true,
        message: "Search cancelled successfully.",
        job: pendingJob,
      });
    }

    // Safely cancel running search
    const runningJob =
      await FreeSearchJob.findOneAndUpdate(
        {
          _id: id,
          user: userId,
          status: "running",
        },
        {
          $set: {
            status: "cancelling",
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      ).select("-workerToken");

    if (runningJob) {
      return res.status(202).json({
        success: true,
        message:
          "Cancellation requested. Waiting for current operations to finish.",
        job: runningJob,
      });
    }

    // Check current search status
    const existingJob = await FreeSearchJob.findOne({
      _id: id,
      user: userId,
    }).select("-workerToken");

    if (!existingJob) {
      return res.status(404).json({
        success: false,
        message: "Search not found.",
      });
    }

    if (existingJob.status === "cancelling") {
      return res.status(202).json({
        success: true,
        message: "Search cancellation is in progress.",
        job: existingJob,
      });
    }

    if (existingJob.status === "cancelled") {
      return res.json({
        success: true,
        message: "Search is already cancelled.",
        job: existingJob,
      });
    }

    return res.status(409).json({
      success: false,
      message: "Search is no longer active.",
      job: existingJob,
    });

  } catch (error) {
    console.error(
      "[Cancel Free Search]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to cancel search.",
    });
  }
};

// ========================================
// Exports
// ========================================

module.exports = {
  getAvailability,
  startFreeSearch,
  getFreeSearch,
  getFreeSearchHistory,
  cancelFreeSearch,
};