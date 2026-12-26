require("dotenv").config();

// Runtime Verification
const isDevelopment =
  process.env.NODE_ENV === "development" &&
  !process.env.RENDER;

if (isDevelopment) {
  console.log("[Runtime Verification]", {
    serverFile: __filename,
    workingDirectory: process.cwd(),
    controllerFile: require.resolve(
      "./controllers/freeLeadController"
    ),
    inspectionServiceFile: require.resolve(
      "./services/freeLeadInspectionService"
    ),
    wikidataServiceFile: require.resolve(
      "./services/wikidataBusinessDiscoveryService"
    ),
    processId: process.pid,
  });
}

// Security: Check JWT Secret
if (!process.env.JWT_SECRET) {
  console.error(
    "JWT_SECRET is missing in environment variables!"
  );
  process.exit(1);
}

const express = require("express");
const cors = require("cors");
const axios = require("axios");
const helmet = require("helmet");

// Middleware
const requestLogger = require("./middleware/requestLogger");
const errorHandler = require("./middleware/errorMiddleware");
const notFound = require("./middleware/notFoundMiddleware");

// Existing Routes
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
const freeLeadRoutes = require("./routes/freeLeadRoutes");
const businessImportRoutes = require("./routes/businessImportRoutes");

// Independent Background Search Routes
const freeSearchJobRoutes = require("./routes/freeSearchJobRoutes");

// Database Configuration
const connectDB = require("./config/db");

// Existing Google Search Worker
const {
  startSearchWorker,
  stopSearchWorker,
} = require("./services/searchWorkerService");

// Independent Free Search Worker
const {
  startFreeSearchWorker,
  stopFreeSearchWorker,
} = require("./services/freeSearchWorkerService");

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Proxy Configuration for Render
if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
  console.log("Render Trust Proxy Enabled");
}

// Security Headers
app.use(helmet());

// CORS Configuration
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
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

      return callback(
        new Error("Not allowed by CORS")
      );
    },

    credentials: true,
  })
);

// Body Parser
app.use(express.json({ limit: "1mb" }));

// Request Logger
app.use(requestLogger);

// Free Lead API Runtime Debugging
if (isDevelopment) {
  app.use("/api/free-leads", (req, res, next) => {
    console.log("[Free Lead API Request]", {
      method: req.method,
      url: req.originalUrl,
      processId: process.pid,
    });

    res.setHeader(
      "X-Lead-Finder-Process",
      String(process.pid)
    );

    res.on("finish", () => {
      console.log("[Free Lead API Response]", {
        statusCode: res.statusCode,
        processId: process.pid,
      });
    });

    next();
  });
}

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
    console.error(
      "Cities API Error:",
      error.message
    );

    return res.status(502).json({
      error: true,
      msg: "Unable to fetch cities from external API.",
      data: [],
    });
  }
});

// ========================================
// Existing API Routes
// ========================================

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

// ========================================
// Free Lead Search API
// ========================================

app.use("/api/free-leads", freeLeadRoutes);

// ========================================
// Independent Background Search API
// ========================================

app.use("/api/free-search-jobs", freeSearchJobRoutes);

// ========================================
// Business Import API
// ========================================

app.use("/api/business-import", businessImportRoutes);

// ========================================
// Home Route
// ========================================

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
  process.env.GOOGLE_PLACES_API_KEY?.trim()
    ? "Configured"
    : "Not Configured"
);

// 404 Not Found Middleware
app.use("/api/follow-ups", require("./routes/followUpRoutes"));

app.use(notFound);

// Global Error Handling Middleware
app.use(errorHandler);

// ========================================
// Start Server
// ========================================

const startServer = async () => {
  try {
    // Connect MongoDB
    await connectDB();

    // Start Express Server
    const server = app.listen(PORT);

    // Server Listening Error
    server.on("error", (error) => {
      console.error(
        "Server listening failed:",
        error.message
      );

      process.exit(1);
    });

    // Start workers only after server is listening
    server.once("listening", async () => {
      try {
        // Existing Google Search Worker
        await startSearchWorker();

        // Independent Free Search Worker
        await startFreeSearchWorker();

        console.log(
          "========================================"
        );

        console.log(
          `Server running on http://localhost:${PORT}`
        );

        console.log(
          "Process ID:", process.pid
        );

        console.log(
          "Health Check: GET /healthz"
        );

        console.log(
          "Free Lead Search API: POST /api/free-leads/search"
        );

        console.log(
          "Free Background Search API: POST /api/free-search-jobs"
        );

        console.log(
          "Free Search Availability: GET /api/free-search-jobs/availability"
        );

        console.log(
          "Business Import API: POST /api/business-import"
        );

        console.log(
          "========================================"
        );

      } catch (error) {
        console.error(
          "Worker startup failed:",
          error.message
        );

        process.exit(1);
      }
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
