const CountryNiche = require("../models/CountryNiche");

// GET All Enabled Markets
const getMarkets = async (req, res) => {
  try {
    const records = await CountryNiche.find({
      enabled: true,
    })
      .sort({ country: 1, niche: 1 })
      .lean();

    const markets = new Map();

    for (const record of records) {
      if (!markets.has(record.countryCode)) {
        markets.set(record.countryCode, {
          country: record.country,
          countryCode: record.countryCode,
          niches: [],
        });
      }

      markets.get(record.countryCode).niches.push({
        niche: record.niche,
        nicheCode: record.nicheCode,
      });
    }

    const countries = Array.from(markets.values());

    return res.status(200).json({
      success: true,
      totalCountries: countries.length,
      totalCombinations: records.length,
      data: countries,
    });

  } catch (error) {
    console.error("Get Markets Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve markets.",
    });
  }
};

// GET Allowed Niches by Country Code
const getCountryNiches = async (req, res) => {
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

    const records = await CountryNiche.find({
      countryCode,
      enabled: true,
    })
      .sort({ niche: 1 })
      .lean();

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No enabled niches found for this country.",
      });
    }

    const niches = records.map((record) => ({
      niche: record.niche,
      nicheCode: record.nicheCode,
    }));

    return res.status(200).json({
      success: true,
      country: records[0].country,
      countryCode,
      totalNiches: niches.length,
      data: niches,
    });

  } catch (error) {
    console.error(
      "Get Country Niches Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve country niches.",
    });
  }
};

// GET All Markets (Admin Only)
const getAllMarkets = async (req, res) => {
  try {
    const records = await CountryNiche.find()
      .sort({ country: 1, niche: 1 })
      .lean();

    const enabled = records.filter(
      (record) => record.enabled
    ).length;

    return res.status(200).json({
      success: true,

      totalMarkets: records.length,

      enabledMarkets: enabled,

      disabledMarkets: records.length - enabled,

      data: records,
    });

  } catch (error) {
    console.error(
      "Admin Markets Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve markets.",
    });
  }
};

// Enable or Disable Market (Admin Only)
const updateMarketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { enabled } = req.body || {};

    // Validate Market ID
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid market ID.",
      });
    }

    // Validate Enabled Status
    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Enabled status must be true or false.",
      });
    }

    // Update Market Status
    const market = await CountryNiche.findByIdAndUpdate(
      id,
      {
        $set: {
          enabled,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!market) {
      return res.status(404).json({
        success: false,
        message: "Market not found.",
      });
    }

    return res.status(200).json({
      success: true,

      message: enabled
        ? "Market enabled successfully!"
        : "Market disabled successfully!",

      data: market,
    });

  } catch (error) {
    console.error(
      "Update Market Status Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to update market status.",
    });
  }
};

module.exports = {
  getMarkets,
  getCountryNiches,
  getAllMarkets,
  updateMarketStatus,
};

