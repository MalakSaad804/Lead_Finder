const City = require("../models/City");
const CountryNiche = require("../models/CountryNiche");

// Escape Regex Special Characters
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Check Enabled Country
const isCountryEnabled = async (countryCode) => {
  return Boolean(
    await CountryNiche.exists({
      countryCode,
      enabled: true,
    })
  );
};

// Get Cities by Country
const getCities = async (req, res) => {
  try {
    const countryCode = String(
      req.params.countryCode || ""
    ).trim().toUpperCase();

    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid country code.",
      });
    }

    if (!(await isCountryEnabled(countryCode))) {
      return res.status(400).json({
        success: false,
        message: "This country is not enabled.",
      });
    }

    const {
      q = "",
      admin1 = "",
      page = "1",
      limit = "100",
    } = req.query;

    if (
      typeof q !== "string" ||
      typeof admin1 !== "string" ||
      q.length > 100 ||
      admin1.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid city search filters.",
      });
    }

    const pageNumber = Number(page);
    const pageLimit = Number(limit);

    if (
      typeof page !== "string" ||
      typeof limit !== "string" ||
      !Number.isSafeInteger(pageNumber) ||
      pageNumber < 1 ||
      pageNumber > 10000 ||
      !Number.isSafeInteger(pageLimit) ||
      pageLimit < 1 ||
      pageLimit > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters.",
      });
    }

    const filters = {
      countryCode,
      enabled: true,
    };

    // City Autocomplete
    if (q.trim()) {
      filters.name = {
        $regex: escapeRegex(q.trim()),
        $options: "i",
      };
    }

    // State or Region Filter
    if (admin1.trim()) {
      filters.admin1 = {
        $regex: `^${escapeRegex(admin1.trim())}$`,
        $options: "i",
      };
    }

    const [cities, total] = await Promise.all([
      City.find(filters)
        .select(
          "geonameId countryCode name admin1 latitude longitude population"
        )
        .sort({
          name: 1,
          admin1: 1,
          geonameId: 1,
        })
        .skip((pageNumber - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),

      City.countDocuments(filters),
    ]);

    return res.status(200).json({
      success: true,
      countryCode,
      totalCities: total,

      pagination: {
        page: pageNumber,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
        hasNextPage:
          pageNumber * pageLimit < total,
      },

      source: "GeoNames",
      attribution: "https://www.geonames.org/",
      license: "CC BY 4.0",

      data: cities,
    });

  } catch (error) {
    console.error("Get Cities Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve cities.",
    });
  }
};

// Get States and Regions by Country
const getCityRegions = async (req, res) => {
  try {
    const countryCode = String(
      req.params.countryCode || ""
    ).trim().toUpperCase();

    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid country code.",
      });
    }

    if (!(await isCountryEnabled(countryCode))) {
      return res.status(400).json({
        success: false,
        message: "This country is not enabled.",
      });
    }

    const regions = await City.distinct(
      "admin1",
      {
        countryCode,
        enabled: true,
      }
    );

    const data = regions
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return res.status(200).json({
      success: true,
      countryCode,
      totalRegions: data.length,
      data,
    });

  } catch (error) {
    console.error("Get Regions Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve regions.",
    });
  }
};

module.exports = {
  getCities,
  getCityRegions,
};
