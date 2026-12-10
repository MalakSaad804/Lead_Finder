
const Lead = require("../models/Lead");

// Normalize text for duplicate checking
const normalizeText = (value = "") => {
  return String(value)
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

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
    country: new RegExp(`^${country.trim()}$`, "i"),
    city: new RegExp(`^${city.trim()}$`, "i"),
    niche: new RegExp(`^${niche.trim()}$`, "i"),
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
    const { country, city, niche, status } = req.query;

    const filters = {
      user: req.user.id,
    };

    if (country) filters.country = country;
    if (city) filters.city = city;
    if (niche) filters.niche = niche;
    if (status) filters.status = status;

    const leads = await Lead.find(filters).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      totalLeads: leads.length,
      leads,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// POST: Create Lead with Duplicate Detection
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
      osmId,
    } = req.body;

    if (!name || !country || !city || !niche) {
      return res.status(400).json({
        success: false,
        message: "Name, country, city and niche are required.",
      });
    }

    // Check duplicate for the logged-in user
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
        message: "This lead already exists in your account.",
        lead: duplicate,
      });
    }

    const newLead = await Lead.create({
      name,
      country,
      city,
      niche,
      status: status || "New Lead",
      address,
      phone,
      website,
      latitude,
      longitude,
      mapLink,
      osmId,
      user: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Lead Created Successfully!",
      lead: newLead,
    });
  } catch (error) {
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
      osmId,
    } = req.body;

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

    const updatedValues = {
      name: name ?? existingLead.name,
      country: country ?? existingLead.country,
      city: city ?? existingLead.city,
      niche: niche ?? existingLead.niche,
    };

    const duplicate = await findDuplicateLead({
      ...updatedValues,
      userId: req.user.id,
      excludeId: req.params.id,
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Another lead with these details already exists.",
      });
    }

    const allowedUpdates = {};

    if (name !== undefined) allowedUpdates.name = name;
    if (country !== undefined) allowedUpdates.country = country;
    if (city !== undefined) allowedUpdates.city = city;
    if (niche !== undefined) allowedUpdates.niche = niche;
    if (status !== undefined) allowedUpdates.status = status;
    if (address !== undefined) allowedUpdates.address = address;
    if (phone !== undefined) allowedUpdates.phone = phone;
    if (website !== undefined) allowedUpdates.website = website;
    if (latitude !== undefined) allowedUpdates.latitude = latitude;
    if (longitude !== undefined) allowedUpdates.longitude = longitude;
    if (mapLink !== undefined) allowedUpdates.mapLink = mapLink;
    if (osmId !== undefined) allowedUpdates.osmId = osmId;

    const updatedLead = await Lead.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
      },
      {
        $set: allowedUpdates,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Lead Updated Successfully!",
      lead: updatedLead,
    });
  } catch (error) {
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
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
};
