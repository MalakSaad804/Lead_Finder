
const mongoose = require("mongoose");
const ExportHistory = require("../models/ExportHistory");
const Lead = require("../models/Lead");

// Create Export History
const createExportHistory = async (req, res) => {
  try {
    const {
      fileName,
      fileType,
      leadIds,
    } = req.body || {};

    // Validate File Name
    if (
      typeof fileName !== "string" ||
      !fileName.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "File name is required!",
      });
    }

    // Validate File Type
    if (!["CSV", "XLSX"].includes(fileType)) {
      return res.status(400).json({
        success: false,
        message: "File type must be CSV or XLSX!",
      });
    }

    // Validate Lead IDs
    if (
      !Array.isArray(leadIds) ||
      leadIds.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "At least one Lead ID is required!",
      });
    }

    const invalidIds = leadIds.some(
      (id) =>
        typeof id !== "string" ||
        !mongoose.Types.ObjectId.isValid(id)
    );

    if (invalidIds) {
      return res.status(400).json({
        success: false,
        message: "One or more Lead IDs are invalid!",
      });
    }

    // Remove Duplicate IDs
    const uniqueIds = [
      ...new Set(
        leadIds.map((id) => id.toLowerCase())
      ),
    ];

    // Verify Lead Ownership
    const userLeads = await Lead.find({
      _id: {
        $in: uniqueIds,
      },

      user: req.user.id,
    }).select("_id source googlePlaceId");

    if (userLeads.length !== uniqueIds.length) {
      return res.status(403).json({
        success: false,
        message:
          "Some leads do not belong to your account!",
      });
    }

    // Prevent Google Places Lead Export
    const restrictedLeads = userLeads.filter(
      (lead) =>
        lead.source === "Google Places" ||
        Boolean(lead.googlePlaceId)
    );

    if (restrictedLeads.length > 0) {
      return res.status(403).json({
        success: false,

        message:
          "Google Places leads are not eligible for CSV or XLSX export.",

        restrictedCount: restrictedLeads.length,
      });
    }

    // Check Previous Exports in Same Format
    const previousExports =
      await ExportHistory.find({
        user: req.user.id,

        fileType,

        leadIds: {
          $in: uniqueIds,
        },
      }).select("leadIds");

    const previouslyExportedIds = new Set(
      previousExports.flatMap((item) =>
        (item.leadIds || []).map(
          (id) => id.toString()
        )
      )
    );

    const duplicateIds = uniqueIds.filter(
      (id) => previouslyExportedIds.has(id)
    );

    if (duplicateIds.length > 0) {
      return res.status(409).json({
        success: false,

        message:
          `Some leads have already been exported as ${fileType}. Please refresh your leads.`,

        duplicateCount: duplicateIds.length,
      });
    }

    // Save Export History
    const history = await ExportHistory.create({
      user: req.user.id,

      fileName: fileName.trim(),

      fileType,

      totalLeads: uniqueIds.length,

      leadIds: uniqueIds,
    });

    return res.status(201).json({
      success: true,

      message:
        "Export History Saved Successfully!",

      history,
    });

  } catch (error) {
    console.error(
      "Create Export History Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to save export history.",
    });
  }
};

// Get User Export History
const getExportHistory = async (req, res) => {
  try {
    const history = await ExportHistory.find({
      user: req.user.id,
    }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,

      totalHistory: history.length,

      history,
    });

  } catch (error) {
    console.error(
      "Get Export History Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve export history.",
    });
  }
};

// Get Exported Lead IDs Separately
// for CSV and XLSX
const getExportedLeadIds = async (req, res) => {
  try {
    const history = await ExportHistory.find({
      user: req.user.id,
    }).select("fileType leadIds");

    // CSV Exported Lead IDs
    const csvExportedLeadIds = [
      ...new Set(
        history
          .filter(
            (item) => item.fileType === "CSV"
          )
          .flatMap((item) =>
            (item.leadIds || []).map(
              (id) => id.toString()
            )
          )
      ),
    ];

    // XLSX Exported Lead IDs
    const xlsxExportedLeadIds = [
      ...new Set(
        history
          .filter(
            (item) => item.fileType === "XLSX"
          )
          .flatMap((item) =>
            (item.leadIds || []).map(
              (id) => id.toString()
            )
          )
      ),
    ];

    return res.status(200).json({
      success: true,

      csvExportedLeadIds,

      xlsxExportedLeadIds,

      totalCSVExported:
        csvExportedLeadIds.length,

      totalXLSXExported:
        xlsxExportedLeadIds.length,
    });

  } catch (error) {
    console.error(
      "Get Exported Lead IDs Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve exported lead IDs.",
    });
  }
};

// Export Controllers
module.exports = {
  createExportHistory,
  getExportHistory,
  getExportedLeadIds,
};
