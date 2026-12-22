const OpenBusiness = require("../models/OpenBusiness");
const OpenCatalog = require("../models/OpenCatalog");
const { grantFreeResults } = require("../services/freeCatalogQuota");
const { validateSearchJob } = require("../services/searchValidationService");
const { FREE_NICHES, presentFeature } = require("../services/freeCatalogData");

const searchFreeCatalog = async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const input = req.body || {};
    const job = await validateSearchJob({
      country: input.country, niche: input.niche, cityIds: input.cityIds,
      requestedLeads: input.requestedLeads,
    });
    if (!Object.hasOwn(FREE_NICHES, job.nicheCode)) {
      return res.status(400).json({ success: false, message: "Free OSM catalog supports Real Estate and Clinics only." });
    }
    if (input.websiteListedOnly !== undefined && typeof input.websiteListedOnly !== "boolean") {
      return res.status(400).json({ success: false, message: "Invalid website filter." });
    }
    // Query a published snapshot only; no Google, Overpass or business website calls.
    const catalogs = await OpenCatalog.find({ countryCodes: job.countryCode }).lean();
    if (!catalogs.length) return res.json({
      success: true, data: [], catalogReady: false,
      message: "No free catalog has been imported for this country. Ask your administrator to import an OpenStreetMap extract.",
    });
    const filter = {
      $or: catalogs.map(c => ({ scope: c._id, snapshot: c.snapshot })),
      countryCode: job.countryCode, nicheCode: job.nicheCode, cityId: { $in: job.cityIds },
    };
    if (input.websiteListedOnly === true) filter.website = { $type: "string", $ne: "" };
    const rows = await OpenBusiness.aggregate([
      { $match: filter },
      { $sort: { cityDistanceKm: 1, osmId: 1 } },
      { $group: { _id: "$whatsappNumber", lead: { $first: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$lead" } },
      { $sort: { cityDistanceKm: 1, osmId: 1 } },
      { $limit: job.requestedLeads },
    ]);
    const granted = await grantFreeResults(req.user.id, rows.length);
    const unique = rows.slice(0, granted).map(presentFeature);
    return res.json({
      success: true, data: unique, catalogReady: true, requested: job.requestedLeads,
      count: unique.length, importedAt: catalogs.map(c => c.importedAt).sort().at(-1),
      message: granted < rows.length ? "Daily lead limit reached. Only the remaining allowed results are shown." : unique.length < job.requestedLeads ? "Only matching businesses with explicit WhatsApp tags are shown. Coverage may be limited." : null,
    });
  } catch (error) {
    const status = [400, 429].includes(error.statusCode) ? error.statusCode : 500;
    return res.status(status).json({ success: false, message: status !== 500 ? error.message : "Unable to search free catalog." });
  }
};

module.exports = { searchFreeCatalog };
