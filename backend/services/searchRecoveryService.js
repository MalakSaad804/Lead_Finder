const Search = require("../models/Search");
const config = require("../config/searchConfig");

// Recover Interrupted Search Jobs
const recoverInterruptedJobs = async () => {
  const staleBefore = new Date(
    Date.now() - config.JOB_STALE_TIMEOUT_MS
  );

  const result = await Search.updateMany(
    {
      status: "running",

      $or: [
        {
          lastHeartbeatAt: {
            $lt: staleBefore,
          },
        },
        {
          lastHeartbeatAt: null,
          updatedAt: {
            $lt: staleBefore,
          },
        },
      ],
    },
    {
      $set: {
        status: "paused",
        workerToken: null,
        currentCity: "",
        pausedAt: new Date(),

        errorMessage:
          "Search interrupted or worker heartbeat expired.",

        shortfallReason:
          "Previous results preserved. Retry is available.",
      },
    }
  );

  if (result.modifiedCount > 0) {
    console.log(
      "Interrupted Search Jobs Recovered:",
      result.modifiedCount
    );
  }

  return result.modifiedCount;
};

module.exports = {
  recoverInterruptedJobs,
};
