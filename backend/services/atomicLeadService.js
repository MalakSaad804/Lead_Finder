const mongoose = require("mongoose");
const { activeJobFilter, targetProgress } = require("./searchJobLease");

const Search = require("../models/Search");
const SearchResult = require("../models/SearchResult");
const DailyUsage = require("../models/DailyUsage");

const config = require("../config/searchConfig");

const {
  getUsageDate,
  ensureDailyUsage,
} = require("./dailyUsageService");

// Check Transaction Support
const checkTransactionSupport = async () => {
  const result = await mongoose.connection.db
    .admin()
    .command({ hello: 1 });

  return Boolean(
    result.setName || result.msg === "isdbgrid"
  );
};

// Atomically Commit Qualified Lead
const commitQualifiedLead = async (job, candidate) => {
  const supported = await checkTransactionSupport();

  if (!supported) {
    throw new Error(
      "Atomic lead accounting requires MongoDB replica set."
    );
  }

  const date = getUsageDate();

  await ensureDailyUsage(job.user, date);

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      // Verify Active Job
      const activeJob = await Search.findOne({
        ...activeJobFilter(job),
        $expr: {
          $lt: ["$totalLeads", "$requestedLeads"],
        },
      }).session(session);

      if (!activeJob) {
        return { committed: false };
      }

      // Prevent Duplicate Qualification
      const result = await SearchResult.findOneAndUpdate(
        {
          _id: candidate._id,
          searchJob: job._id,
          user: job.user,
          qualificationStatus: "pending",
        },
        {
          $set: {
            qualificationStatus: "qualified",
          },
        },
        {
          new: true,
          session,
        }
      );

      if (!result) {
        return { committed: false };
      }

      // Enforce Daily Lead Limit
      const usage = await DailyUsage.findOneAndUpdate(
        {
          user: job.user,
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
          session,
        }
      );

      if (!usage) {
        const error = new Error(
          "Daily qualified lead limit reached."
        );

        error.code = "DAILY_LEAD_LIMIT_REACHED";
        error.statusCode = 429;

        throw error;
      }

      // Update Search Job Counter
      const updatedJob = await Search.findOneAndUpdate(
        {
          ...activeJobFilter(job),
        },
        {
          $inc: {
            totalLeads: 1,
          },
          $set: {
            lastHeartbeatAt: new Date(),
            progress: targetProgress(activeJob.totalLeads + 1, activeJob.requestedLeads),
          },
        },
        {
          new: true,
          session,
        }
      );

      if (!updatedJob) {
        throw new Error(
          "Search job is no longer active."
        );
      }

      return {
        committed: true,
        totalLeads: updatedJob.totalLeads,
        generatedLeads: usage.generatedLeads,
      };
    });

  } finally {
    await session.endSession();
  }
};

module.exports = {
  checkTransactionSupport,
  commitQualifiedLead,
};
