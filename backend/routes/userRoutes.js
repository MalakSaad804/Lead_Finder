
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getAllUsers,
  getUserDashboard,
  updateUserStatus,
} = require("../controllers/userController");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const loginLimiter = require("../middleware/rateLimitMiddleware");

// Test User Route
router.get("/", (req, res) => {
  res.json({
    success: true,
    message: "User Routes Working!",
  });
});

// Register User
router.post("/register", registerUser);

// Login User with Rate Limiter
router.post("/login", loginLimiter, loginUser);

// Protected Profile Route
router.get("/profile", protect, (req, res) => {
  res.json({
    success: true,
    message: "Protected Profile Accessed Successfully!",
    user: req.user,
  });
});

// Admin Only Route
router.get(
  "/admin",
  protect,
  authorizeRoles("admin"),
  (req, res) => {
    res.json({
      success: true,
      message: "Welcome Admin! Access Granted.",
      user: req.user,
    });
  }
);

// Get All Users (Admin Only)
router.get(
  "/all",
  protect,
  authorizeRoles("admin"),
  getAllUsers
);

// Dashboard Route (Admin and User)
router.get(
  "/dashboard",
  protect,
  authorizeRoles("admin", "user"),
  getUserDashboard
);

// Update User Status (Admin Only)
router.patch(
  "/:id/status",
  protect,
  authorizeRoles("admin"),
  updateUserStatus
);

module.exports = router;
