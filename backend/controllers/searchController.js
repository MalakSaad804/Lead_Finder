
const Search = require("../models/Search");

// Create Search Job
const createSearchJob = async (req, res) => {
  try {
    const { country, city, niche } = req.body;

    if (!country || !city || !niche) {
      return res.status(400).json({
        success: false,
        message: "Country, city and niche are required",
      });
    }

    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User ID not found in JWT token",
      });
    }

    const searchJob = await Search.create({
      user: userId,
      country,
      city,
      niche,
      status: "pending",
      progress: 0,
    });

    return res.status(201).json({
      success: true,
      message: "Search Job Created Successfully",
      searchJob,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get User Search Jobs
const getSearchJobs = async (req, res) => {
  try {
    const searchJobs = await Search.find({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: searchJobs.length,
      searchJobs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update Search Job Progress
const updateSearchJobProgress = async (req, res) => {
  try {
    const { status, progress, totalLeads } = req.body;

    const searchJob = await Search.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!searchJob) {
      return res.status(404).json({
        success: false,
        message: "Search Job Not Found",
      });
    }

    if (status !== undefined) {
      searchJob.status = status;
    }

    if (progress !== undefined) {
      searchJob.progress = progress;
    }

    if (totalLeads !== undefined) {
      searchJob.totalLeads = totalLeads;
    }

    if (status === "running" && !searchJob.startedAt) {
      searchJob.startedAt = new Date();
    }

    if (
      status &&
      ["completed", "failed", "cancelled"].includes(status)
    ) {
      searchJob.completedAt = new Date();
    }

    await searchJob.save();

    return res.status(200).json({
      success: true,
      message: "Search Job Progress Updated",
      searchJob,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Cancel Search Job
const cancelSearchJob = async (req, res) => {
  try {
    const searchJob = await Search.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!searchJob) {
      return res.status(404).json({
        success: false,
        message: "Search Job Not Found",
      });
    }

    if (
      ["completed", "failed", "cancelled"].includes(searchJob.status)
    ) {
      return res.status(400).json({
        success: false,
        message: `Search Job is already ${searchJob.status}`,
      });
    }

    searchJob.status = "cancelled";
    searchJob.completedAt = new Date();

    await searchJob.save();

    return res.status(200).json({
      success: true,
      message: "Search Job Cancelled Successfully",
      searchJob,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createSearchJob,
  getSearchJobs,
  updateSearchJobProgress,
  cancelSearchJob,
};
