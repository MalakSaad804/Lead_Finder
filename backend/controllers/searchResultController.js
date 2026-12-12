const Search = require("../models/Search");
const SearchResult = require("../models/SearchResult");

const getSearchResults = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { id } = req.params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search job ID.",
      });
    }

    const job = await Search.findOne({
      _id: id,
      user: req.user.id,
    }).lean();

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Search job not found.",
      });
    }

    const results = await SearchResult.find({
      searchJob: id,
      user: req.user.id,
      qualificationStatus: "qualified",
    })
      .select(
        "googlePlaceId country countryCode city geonameId niche qualificationStatus savedToMyLeads"
      )
      .sort({ createdAt: 1, _id: 1 })
      .limit(200)
      .lean();

    return res.status(200).json({
      success: true,
      searchJob: {
        id: job._id,
        status: job.status,
        progress: job.progress,
        requestedLeads: job.requestedLeads,
        totalLeads: job.totalLeads,
        totalCities: job.totalCities,
        processedCities: job.processedCities,
        currentCity: job.currentCity,
        apiRequests: job.apiRequests,
        shortfallReason: job.shortfallReason,
        errorMessage: job.errorMessage,
      },
      count: results.length,
      data: results,
    });

  } catch (error) {
    console.error("Search Results Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search results.",
    });
  }
};

module.exports = {
  getSearchResults,
};
