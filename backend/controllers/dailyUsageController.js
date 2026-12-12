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

module.exports = {
  getMyDailyUsage,
};
