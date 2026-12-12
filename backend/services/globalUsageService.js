const GlobalUsage = require("../models/GlobalUsage");

const GLOBAL_DAILY_LIMIT = Number(
  process.env.GLOBAL_DAILY_API_LIMIT ?? 300
);

if (
  !Number.isSafeInteger(GLOBAL_DAILY_LIMIT) ||
  GLOBAL_DAILY_LIMIT < 1
) {
  throw new Error("Invalid global API limit.");
}

const consumeGlobalApiRequest = async (type) => {
  const fields = {
    search: "searchRequests",
    details: "detailsRequests",
  };

  if (!Object.hasOwn(fields, type)) {
    throw new Error("Invalid API request type.");
  }

  const date = new Date().toISOString().slice(0, 10);

  try {
    await GlobalUsage.updateOne(
      { date },
      { $setOnInsert: { date } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const usage = await GlobalUsage.findOneAndUpdate(
    {
      date,
      apiRequests: {
        $lt: GLOBAL_DAILY_LIMIT,
      },
    },
    {
      $inc: {
        apiRequests: 1,
        [fields[type]]: 1,
      },
    },
    { new: true }
  );

  if (!usage) {
    const error = new Error(
      "System daily API limit reached."
    );

    error.statusCode = 429;
    error.code = "GLOBAL_API_LIMIT_REACHED";

    throw error;
  }

  return usage;
};

module.exports = {
  consumeGlobalApiRequest,
  GLOBAL_DAILY_LIMIT,
};
