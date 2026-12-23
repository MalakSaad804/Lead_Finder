const {
  importBusinesses,
} = require("../services/businessImportService");

// Import Business Records
async function importBusinessRecords(req, res) {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const {
      businesses,
      country,
      city,
      niche,
      authorized,
    } = req.body || {};

    if (authorized !== true) {
      return res.status(400).json({
        success: false,
        message: "Business import permission is required.",
      });
    }

    if (
      ![country, city, niche].every(
        (value) =>
          typeof value === "string" && value.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Country, city and niche are required.",
      });
    }

    if (
      !Array.isArray(businesses) ||
      businesses.length === 0 ||
      businesses.length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide between 1 and 200 business records.",
      });
    }

    const result = await importBusinesses({
      businesses,
      country,
      city,
      niche,
      userId,
      authorized,
    });

    return res.status(200).json(result);

  } catch (error) {
    console.error(
      "[Business Import Controller]",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to import business records.",
    });
  }
}

// Export Controller
module.exports = {
  importBusinessRecords,
};