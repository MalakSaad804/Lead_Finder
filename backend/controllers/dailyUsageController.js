const {
  getDailyUsage,
} = require("../services/dailyUsageService");

// Get Current User Daily Usage
const getMyDailyUsage = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login again.",
      });
    }

    const usage = await getDailyUsage(userId);

    return res.status(200).json({
      success: true,

      data: {
        date: usage.date,
        timezone: "UTC",

        searchJobs: usage.searchJobs,

        apiRequests: usage.apiRequests,
        searchRequests: usage.searchRequests,
        detailsRequests: usage.detailsRequests,
        failedRequests: usage.failedRequests,

        websiteInspections:
          usage.websiteInspections,

        generatedLeads: usage.generatedLeads,
        reservedLeads: usage.reservedLeads,

        dailyApiLimit: usage.dailyApiLimit,
        dailyLeadLimit: usage.dailyLeadLimit,

        remainingApiRequests:
          usage.remainingApiRequests,

        remainingLeads:
          usage.remainingLeads,
      },
    });

  } catch (error) {
    console.error(
      "Daily Usage Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve daily usage.",
    });
  }
};

const getAdminUsage = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const DailyUsage = require("../models/DailyUsage");
    const GlobalUsage = require("../models/GlobalUsage");
    const Search = require("../models/Search");
    const config = require("../config/searchConfig");
    const { GLOBAL_DAILY_LIMIT } = require("../services/globalUsageService");
    const { getWorkerAvailability } = require("../services/searchWorkerState");
    const date = new Date().toISOString().slice(0, 10);
    const [global, daily, states] = await Promise.all([
      GlobalUsage.findOne({ date }).lean(),
      DailyUsage.aggregate([{ $match: { date } }, { $group: {
        _id: null, searchJobs: { $sum: "$searchJobs" }, generatedLeads: { $sum: "$generatedLeads" },
        failedRequests: { $sum: "$failedRequests" }, websiteInspections: { $sum: "$websiteInspections" }
      } }]),
      Search.aggregate([{ $match: { createdAt: { $gte: new Date(date + "T00:00:00.000Z") } }},
        { $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    const stats = daily[0] || {};
    return res.json({ success: true, data: {
      date, globalApiRequests: global?.apiRequests || 0, globalApiLimit: GLOBAL_DAILY_LIMIT,
      searchRequests: global?.searchRequests || 0, detailsRequests: global?.detailsRequests || 0,
      searchJobs: stats.searchJobs || 0, generatedLeads: stats.generatedLeads || 0,
      failedRequests: stats.failedRequests || 0, websiteInspections: stats.websiteInspections || 0,
      jobStates: Object.fromEntries(states.map(row => [row._id, row.count])),
      perUserApiLimit: config.DAILY_API_REQUEST_LIMIT, perUserLeadLimit: config.DAILY_LEAD_LIMIT,
      worker: getWorkerAvailability(),
    }});
  } catch (error) {
    console.error("Admin usage error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load usage." });
  }
};

module.exports = { getMyDailyUsage, getAdminUsage };
