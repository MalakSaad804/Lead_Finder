
const mongoose = require("mongoose");
const ExportHistory = require("../models/ExportHistory");
const Lead = require("../models/Lead");

// Create Export History
const createExportHistory = async (req, res) => {
  try {
    const { fileName, fileType, totalLeads, leadIds } = req.body;

    if (!fileName || !fileType) {
      return res.status(400).json({
        success: false,
        message: "File name and file type are required!",
      });
    }

    if (!["CSV", "XLSX"].includes(fileType)) {
      return res.status(400).json({
        success: false,
        message: "File type must be CSV or XLSX!",
      });
    }

    const ids = leadIds || [];

    if (!Array.isArray(ids)) {
      return res.status(400).json({
        success: false,
        message: "leadIds must be an array!",
      });
    }

    const invalidIds = ids.some(
      (id) => !mongoose.Types.ObjectId.isValid(id)
    );

    if (invalidIds) {
      return res.status(400).json({
        success: false,
        message: "One or more Lead IDs are invalid!",
      });
    }

    const uniqueIds = [...new Set(ids.map(String))];

    const userLeads = await Lead.find({
      _id: { $in: uniqueIds },
      user: req.user.id,
    }).select("_id");

    if (userLeads.length !== uniqueIds.length) {
      return res.status(403).json({
        success: false,
        message: "Some leads do not belong to your account!",
      });
    }

    const history = await ExportHistory.create({
      user: req.user.id,
      fileName,
      fileType,
      totalLeads:
        uniqueIds.length > 0
          ? uniqueIds.length
          : Number(totalLeads) || 0,
      leadIds: uniqueIds,
    });

    res.status(201).json({
      success: true,
      message: "Export History Saved Successfully!",
      history,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get User Export History
const getExportHistory = async (req, res) => {
  try {
    const history = await ExportHistory.find({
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

// Get Exported Lead IDs Separately for CSV and XLSX
const getExportedLeadIds = async (req, res) => {
  try {
    const history = await ExportHistory.find({
      user: req.user.id,
    }).select("fileType leadIds");

    const csvExportedLeadIds = [
      ...new Set(
        history
          .filter((item) => item.fileType === "CSV")
          .flatMap((item) =>
            (item.leadIds || []).map((id) => id.toString())
          )
      ),
    ];

    const xlsxExportedLeadIds = [
      ...new Set(
        history
          .filter((item) => item.fileType === "XLSX")
          .flatMap((item) =>
            (item.leadIds || []).map((id) => id.toString())
          )
      ),
    ];

    res.status(200).json({
      success: true,
      csvExportedLeadIds,
      xlsxExportedLeadIds,
      totalCSVExported: csvExportedLeadIds.length,
      totalXLSXExported: xlsxExportedLeadIds.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createExportHistory,
  getExportHistory,
  getExportedLeadIds,
};
