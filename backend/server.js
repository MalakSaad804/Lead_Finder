
require("dotenv").config();

// Security: Check JWT Secret
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing in environment variables!");
  process.exit(1);
}

const express = require("express");
const cors = require("cors");
const axios = require("axios");
const helmet = require("helmet");

const requestLogger = require("./middleware/requestLogger");
const errorHandler = require("./middleware/errorMiddleware");
const notFound = require("./middleware/notFoundMiddleware");

const leadRoutes = require("./routes/leadRoutes");
const userRoutes = require("./routes/userRoutes");
const searchHistoryRoutes = require("./routes/searchHistoryRoutes");
const exportHistoryRoutes = require("./routes/exportHistoryRoutes");
const googlePlacesRoutes = require("./routes/googlePlacesRoutes");
const searchRoutes = require("./routes/searchRoutes");
const marketRoutes = require("./routes/marketRoutes");
const dailyUsageRoutes = require("./routes/dailyUsageRoutes");
const manualInspectionRoutes = require("./routes/manualInspectionRoutes");
const freeCatalogRoutes = require("./routes/freeCatalogRoutes");

const connectDB = require("./config/db");

const {
  startSearchWorker,
  stopSearchWorker,
} = require("./services/searchWorkerService");

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Proxy Configuration for Render
if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
  console.log("Render Trust Proxy Enabled");
}

// Security Headers
app.use(helmet());

// CORS Middleware
const allowedOrigins = [
  "http://localhost:5173",
  "https://lead-finder-project-nu.vercel.app",
  "https://lead-finder-frontend-ebon.vercel.app",
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error("Blocked CORS origin:", origin);

      return callback(new Error("Not allowed by CORS"));
    },

    credentials: true,
  })
);

// Body Parser
app.use(express.json());

// Request Logger
app.use(requestLogger);

// Health Check Route
app.get("/healthz", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Lead Finder Backend is Healthy!",
  });
});

// Countries Cities API - Backend Proxy
app.post("/api/countries/cities", async (req, res) => {
  try {
    const { country } = req.body;

    if (!country) {
      return res.status(400).json({
        error: true,
        msg: "Country is required.",
        data: [],
      });
    }

    const response = await axios.post(
      "https://countriesnow.space/api/v0.1/countries/cities",
      { country },
      { timeout: 15000 }
    );

    return res.status(200).json(response.data);

  } catch (error) {
    console.error("Cities API Error:", error.message);

    return res.status(502).json({
      error: true,
      msg: "Unable to fetch cities from external API.",
      data: [],
    });
  }
});

// Existing Routes
app.use("/api/leads-test", leadRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/users", userRoutes);
app.use("/api/search-history", searchHistoryRoutes);
app.use("/api/export-history", exportHistoryRoutes);
app.use("/api/google-places", googlePlacesRoutes);
app.use("/api/search-jobs", searchRoutes);
app.use("/api/markets", marketRoutes);
app.use("/api/daily-usage", dailyUsageRoutes);
app.use("/api/website-inspection", manualInspectionRoutes);
app.use("/api/free-catalog", freeCatalogRoutes);

// Home Route
app.get("/", (req, res) => {
  res.send("Lead Finder Backend is Running!");
});

// About Route
app.get("/about", (req, res) => {
  res.send("Welcome to Lead Finder Project!");
});

// User Route
app.get("/user/:name", (req, res) => {
  res.send("Welcome " + req.params.name);
});

// Search Route
app.get("/search", (req, res) => {
  const city = req.query.city;

  res.send("Searching leads in " + city);
});

// Test API
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Lead Finder API is Working!",
  });
});

// Google Places API Configuration Test
console.log(
  "Google Places API Key:",
  process.env.GOOGLE_PLACES_API_KEY
    ? "Configured"
    : "Not Configured"
);

// 404 Not Found Middleware
app.use(notFound);

// Global Error Handling Middleware
app.use(errorHandler);

// Start Server
const startServer = async () => {
  try {
    await connectDB();

    // Start Background Search Worker
    await startSearchWorker();

    app.listen(PORT, () => {
      console.log(
        `Server running on http://localhost:${PORT}`
      );
    });

  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
