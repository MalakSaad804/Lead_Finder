const DailyUsage = require("../models/DailyUsage");
const config = require("../config/searchConfig");

const {
  consumeGlobalApiRequest,
} = require("./globalUsageService");

const GlobalUsage = require("../models/GlobalUsage");

// Current UTC Date
const getUsageDate = () =>
  new Date().toISOString().slice(0, 10);

// Create Usage Limit Error
const limitError = (message, code) => {
  const error = new Error(message);

  error.statusCode = 429;
  error.code = code;

  return error;
};

// Ensure Daily Usage Record Exists
const ensureDailyUsage = async (
  userId,
  date = getUsageDate()
) => {
  await DailyUsage.init();
  try {
    await DailyUsage.updateOne(
      {
        user: userId,
        date,
      },
      {
        $setOnInsert: {
          user: userId,
          date,
        },
      },
      {
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }
  }

  return date;
};

// Get Current Daily Usage
const getDailyUsage = async (userId) => {
  const date = await ensureDailyUsage(userId);

  const usage = await DailyUsage.findOne({
    user: userId,
    date,
  }).lean();

  return {
    ...usage,

    dailyApiLimit:
      config.DAILY_API_REQUEST_LIMIT,

    dailyLeadLimit:
      config.DAILY_LEAD_LIMIT,

    remainingApiRequests: Math.max(
      0,
      config.DAILY_API_REQUEST_LIMIT -
        usage.apiRequests
    ),

    remainingLeads: Math.max(
      0,
      config.DAILY_LEAD_LIMIT -
        usage.generatedLeads -
        usage.reservedLeads
    ),
  };
};

// Atomically Reserve One Google API Request
const consumeApiRequest = async (
  userId,
  requestType
) => {
  const allowedTypes = {
    search: "searchRequests",
    details: "detailsRequests",
  };

  if (!Object.hasOwn(allowedTypes, requestType)) {
    throw new Error("Invalid API request type.");
  }

  const date = await ensureDailyUsage(userId);

  const field = allowedTypes[requestType];

  // Ensure quota indexes are initialized
  await DailyUsage.init();
  await GlobalUsage.init();

  const usage = await DailyUsage.findOneAndUpdate(
    {
      user: userId,
      date,

      apiRequests: {
        $lt: config.DAILY_API_REQUEST_LIMIT,
      },
    },
    {
      $inc: {
        apiRequests: 1,
        [field]: 1,
      },
    },
    {
      new: true,
    }
  );

  if (!usage) {
    throw limitError(
      "Daily Google Places API request limit reached.",
      "DAILY_API_LIMIT_REACHED"
    );
  }

  // Reserve global capacity only after the user is within their own limit.
  // Roll back only a confirmed global capacity rejection; ambiguous DB failures remain counted.
  try {
    await consumeGlobalApiRequest(requestType, date);
  } catch (error) {
    if (error.code === "GLOBAL_API_LIMIT_REACHED") {
      await DailyUsage.updateOne({ user: userId, date, apiRequests: { $gt: 0 }, [field]: { $gt: 0 } },
        { $inc: { apiRequests: -1, [field]: -1 } });
    }
    throw error;
  }

  return {
    date,
    apiRequests: usage.apiRequests,
    remainingApiRequests: Math.max(
      0,
      config.DAILY_API_REQUEST_LIMIT -
        usage.apiRequests
    ),
  };
};

// Track Failed API Request
const recordFailedRequest = async (
  userId,
  date
) => {
  await DailyUsage.updateOne(
    {
      user: userId,
      date,
    },
    {
      $inc: {
        failedRequests: 1,
      },
    }
  );
};

// Track Website Inspection
const recordWebsiteInspection = async (userId) => {
  const date = await ensureDailyUsage(userId);

  await DailyUsage.updateOne(
    {
      user: userId,
      date,
    },
    {
      $inc: {
        websiteInspections: 1,
      },
    }
  );
};

// Atomically Count One Qualified Lead
const consumeLeadCapacity = async (userId) => {
  const date = await ensureDailyUsage(userId);

  const usage = await DailyUsage.findOneAndUpdate(
    {
      user: userId,
      date,

      $expr: {
        $lt: [
          {
            $add: [
              "$generatedLeads",
              "$reservedLeads",
            ],
          },
          config.DAILY_LEAD_LIMIT,
        ],
      },
    },
    {
      $inc: {
        generatedLeads: 1,
      },
    },
    {
      new: true,
    }
  );

  if (!usage) {
    throw limitError(
      "Daily qualified lead limit reached.",
      "DAILY_LEAD_LIMIT_REACHED"
    );
  }

  return usage;
};

// Track Created Search Job
const recordSearchJob = async (userId) => {
  const date = await ensureDailyUsage(userId);

  await DailyUsage.updateOne(
    {
      user: userId,
      date,
    },
    {
      $inc: {
        searchJobs: 1,
      },
    }
  );
};

module.exports = {
  getUsageDate,
  ensureDailyUsage,
  getDailyUsage,
  consumeApiRequest,
  recordFailedRequest,
  recordWebsiteInspection,
  consumeLeadCapacity,
  recordSearchJob,
};

