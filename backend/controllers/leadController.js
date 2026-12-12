
const Lead = require("../models/Lead");

// Normalize text for duplicate checking
const normalizeText = (value = "") => {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
};

// Escape regular expression characters
const escapeRegex = (value = "") => {
  return String(value).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

// Validate required text
const validText = (value) =>
  typeof value === "string" &&
  value.trim().length > 0;

// Check whether a similar lead already exists
const findDuplicateLead = async ({
  name,
  country,
  city,
  niche,
  userId,
  excludeId,
}) => {
  const filters = {
    user: userId,

    source: {
      $ne: "Google Places",
    },

    country: new RegExp(
      `^${escapeRegex(country.trim())}$`,
      "i"
    ),

    city: new RegExp(
      `^${escapeRegex(city.trim())}$`,
      "i"
    ),

    niche: new RegExp(
      `^${escapeRegex(niche.trim())}$`,
      "i"
    ),
  };

  if (excludeId) {
    filters._id = { $ne: excludeId };
  }

  const existingLeads = await Lead.find(filters);

  return existingLeads.find(
    (lead) =>
      normalizeText(lead.name) === normalizeText(name)
  );
};

// GET: Logged-in User's Leads
const getLeads = async (req, res) => {
  try {
    const {
      country,
      city,
      niche,
      status,
      source,
    } = req.query;

    const filters = {
      user: req.user.id,
    };

    if (validText(country)) {
      filters.country = country.trim();
    }

    if (validText(city)) {
      filters.city = city.trim();
    }

    if (validText(niche)) {
      filters.niche = niche.trim();
    }

    if (validText(status)) {
      filters.status = status.trim();
    }

    if (validText(source)) {
      filters.source = source.trim();
    }

    const leads = await Lead.find(filters).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      totalLeads: leads.length,
      leads,
    });

  } catch (error) {
    console.error("Get Leads Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve leads.",
    });
  }
};

// POST: Create Lead
const createLead = async (req, res) => {
  try {
    const {
      name,
      country,
      city,
      niche,
      status,
      address,
      phone,
      website,
      latitude,
      longitude,
      mapLink,
      googlePlaceId,
      source = "Manual",
    } = req.body;

    // Validate required search filters
    if (
      !validText(country) ||
      !validText(city) ||
      !validText(niche)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Country, city and niche are required.",
      });
    }

    // Validate source
    if (
      !["Manual", "Google Places"].includes(source)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead source.",
      });
    }

    const isGoogleLead =
      source === "Google Places";

    // Common lead information
    const leadData = {
      country: country.trim(),
      city: city.trim(),
      niche: niche.trim(),
      status: status || "New Lead",
      source,
      user: req.user.id,
    };

    // Google Places Lead
    if (isGoogleLead) {
      if (!validText(googlePlaceId)) {
        return res.status(400).json({
          success: false,
          message: "Google Place ID is required.",
        });
      }

      const duplicate = await Lead.findOne({
        user: req.user.id,
        googlePlaceId: googlePlaceId.trim(),
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "This Google Places lead already exists in your account.",
          lead: duplicate,
        });
      }

      // Store Place ID and user-selected filters only
      leadData.googlePlaceId = googlePlaceId.trim();

    } else {
      // Manual Lead
      if (googlePlaceId) {
        return res.status(400).json({
          success: false,
          message:
            "Google Place ID requires Google Places source.",
        });
      }

      if (!validText(name)) {
        return res.status(400).json({
          success: false,
          message: "Business name is required.",
        });
      }

      const duplicate = await findDuplicateLead({
        name,
        country,
        city,
        niche,
        userId: req.user.id,
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "This lead already exists in your account.",
          lead: duplicate,
        });
      }

      Object.assign(leadData, {
        name: name.trim(),
        address: address || "",
        phone: phone || "",
        website: website || "",
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        mapLink: mapLink || "",
      });
    }

    // Save lead to MongoDB
    const newLead = await Lead.create(leadData);

    return res.status(201).json({
      success: true,
      message: "Lead Created Successfully!",
      lead: newLead,
    });

  } catch (error) {
    console.error(
      "Create Lead Error:",
      error.message
    );

    // Handle duplicate Google Place ID
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "This lead already exists in your account.",
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// PUT: Update Lead
const updateLead = async (req, res) => {
  try {
    const {
      name,
      country,
      city,
      niche,
      status,
      address,
      phone,
      website,
      latitude,
      longitude,
      mapLink,
    } = req.body;

    // Find logged-in user's lead
    const existingLead = await Lead.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!existingLead) {
      return res.status(404).json({
        success: false,
        message: "Lead Not Found!",
      });
    }

    // Prevent changing lead identity or source
    if (
      req.body.source !== undefined ||
      req.body.googlePlaceId !== undefined
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Lead source and Google Place ID cannot be changed.",
      });
    }

    // Update lead status
    if (status !== undefined) {
      existingLead.status = status;
    }

    // Google Places Lead
    if (existingLead.source === "Google Places") {
      // Allow status updates only
      const restrictedFields = [
        name,
        country,
        city,
        niche,
        address,
        phone,
        website,
        latitude,
        longitude,
        mapLink,
      ];

      if (
        restrictedFields.some(
          (value) => value !== undefined
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Only status updates are allowed for Google Places leads.",
        });
      }

    } else {
      // Manual Lead
      const updatedValues = {
        name: name ?? existingLead.name,
        country: country ?? existingLead.country,
        city: city ?? existingLead.city,
        niche: niche ?? existingLead.niche,
      };

      if (
        !validText(updatedValues.name) ||
        !validText(updatedValues.country) ||
        !validText(updatedValues.city) ||
        !validText(updatedValues.niche)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Name, country, city and niche are required.",
        });
      }

      // Check duplicate manual leads
      const duplicate = await findDuplicateLead({
        ...updatedValues,
        userId: req.user.id,
        excludeId: req.params.id,
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "Another lead with these details already exists.",
        });
      }

      // Allowed manual lead updates
      const allowedUpdates = {
        name,
        country,
        city,
        niche,
        address,
        phone,
        website,
        latitude,
        longitude,
        mapLink,
      };

      for (const [key, value] of Object.entries(
        allowedUpdates
      )) {
        if (value !== undefined) {
          existingLead[key] = value;
        }
      }
    }

    // Save with schema validation
    const updatedLead = await existingLead.save();

    return res.status(200).json({
      success: true,
      message: "Lead Updated Successfully!",
      lead: updatedLead,
    });

  } catch (error) {
    console.error(
      "Update Lead Error:",
      error.message
    );

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE: Delete Lead
const deleteLead = async (req, res) => {
  try {
    const deletedLead = await Lead.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!deletedLead) {
      return res.status(404).json({
        success: false,
        message: "Lead Not Found!",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Lead Deleted Successfully!",
    });

  } catch (error) {
    console.error(
      "Delete Lead Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to delete lead.",
    });
  }
};

module.exports = {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
};
