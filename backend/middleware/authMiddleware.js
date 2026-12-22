
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Authentication Middleware
const protect = async (req, res, next) => {
  try {
    // Get token from request header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Not Authorized! Token Missing.",
      });
    }

    // Extract token
    const token = authHeader.split(" ")[1];

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Save user information
    const account = await User.findById(decoded.id).select("_id role isActive").lean();
    if (!account || account.isActive === false) {
      return res.status(401).json({ success: false, message: "Account unavailable. Please login again." });
    }
    req.user = { ...decoded, id: String(account._id), role: account.role };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or Expired Token!",
    });
  }
};

module.exports = protect;
