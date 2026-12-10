// Lead Validation Middleware

const validateLead = (req, res, next) => {
  const { name, country, city, niche } = req.body;

  // Check Required Fields
  if (!name || !country || !city || !niche) {
    return res.status(400).json({
      success: false,
      message: "All fields are required!",
    });
  }

  // If all fields exist
  next();
};

// Export Middleware
module.exports = validateLead;
