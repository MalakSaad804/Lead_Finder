
const SearchHistory = require("../models/SearchHistory");

// Create Search History
const createSearchHistory = async (req, res) => {
  try {
    const { country, city, niche, totalResults } = req.body;

    if (!country || !city || !niche) {
      return res.status(400).json({
        success: false,
        message: "Country, city and niche are required!",
      });
    }

    const history = await SearchHistory.create({
      user: req.user.id,
      country,
      city,
      niche,
      totalResults: totalResults || 0,
    });

    res.status(201).json({
      success: true,
      message: "Search History Saved Successfully!",
      history,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get User Search History
const getSearchHistory = async (req, res) => {
  try {
    const history = await SearchHistory.find({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalHistory: history.length,
      history,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createSearchHistory,
  getSearchHistory,
};
