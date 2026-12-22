const Search = require("../models/Search");
const Lead = require("../models/Lead");
const SearchResult = require("../models/SearchResult");
const { liveContactCache } = require("../services/liveContactEvidence");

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

    // Check which qualified results exist in My Leads
    const placeIds = results.map(
      (result) => result.googlePlaceId
    );

    const savedLeads = await Lead.find({
      user: req.user.id,
      source: "Google Places",
      googlePlaceId: { $in: placeIds },
    })
      .select("googlePlaceId")
      .lean();

    const savedPlaceIds = new Set(
      savedLeads.map((lead) => lead.googlePlaceId)
    );

    const updatedResults = results.map((result) => ({
      ...result,
      liveContactEvidence: liveContactCache.read(req.user.id, id, result._id),
      savedToMyLeads: savedPlaceIds.has(
        result.googlePlaceId
      ),
    }));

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
      data: updatedResults,
    });

  } catch (error) {
    console.error("Search Results Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve search results.",
    });
  }
};

// Retrieve a single owned result only on demand, within shared API limits.
const getResultDetails = async (req, res) => {
  const { id, resultId } = req.params;
  res.set("Cache-Control", "no-store");
  if (![id, resultId].every(value => /^[a-fA-F0-9]{24}$/.test(value))) {
    return res.status(400).json({ success: false, message: "Invalid result ID." });
  }
  const { consumeApiRequest, recordFailedRequest } = require("../services/dailyUsageService");
  const { getGooglePlaceDetails } = require("../services/googlePlacesService");
  try {
    const result = await SearchResult.findOne({
      _id: resultId, searchJob: id, user: req.user.id, qualificationStatus: "qualified",
    }).lean();
    if (!result) return res.status(404).json({ success: false, message: "Search result not found." });
    const { getWorkerAvailability } = require("../services/searchWorkerState");
    if (req.query.inspect === "true" && !getWorkerAvailability().ready) {
      return res.status(503).json({ success: false, message: "Website qualification is unavailable." });
    }
    const usage = await consumeApiRequest(req.user.id, "details");
    let business;
    try { business = await getGooglePlaceDetails(result.googlePlaceId); }
    catch (error) {
      await recordFailedRequest(req.user.id, usage.date).catch(console.error);
      throw error;
    }
    let inspection = null;
    if (req.query.inspect === "true") {
      if (getWorkerAvailability().ready && business.website) {
        const { recordWebsiteInspection } = require("../services/dailyUsageService");
        const { inspectWebsite } = require("../services/websiteInspectorService");
        await recordWebsiteInspection(req.user.id);
        inspection = await inspectWebsite(business.website);
      }
    }
    return res.json({ success: true, data: business, inspection });
  } catch (error) {
    const quota = error.statusCode === 429 || error.code === "GOOGLE_QUOTA";
    return res.status(quota ? 429 : 502).json({ success: false, message: error.message });
  }
};

module.exports = { getSearchResults, getResultDetails };
