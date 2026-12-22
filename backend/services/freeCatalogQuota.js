const DailyUsage = require("../models/DailyUsage");
const config = require("../config/searchConfig");
const { ensureDailyUsage } = require("./dailyUsageService");

// Count only results actually granted, atomically across simultaneous searches.
// A repeated search is a new grant, not an exemption from the daily result cap.
async function grantFreeResults(userId, requested) {
  if (!Number.isInteger(requested) || requested < 0 || requested > 200) throw new Error("Invalid result count.");
  if (!requested) return 0;
  await DailyUsage.init();
  const date = await ensureDailyUsage(userId);
  for (let attempt = 0; attempt < 4; attempt++) {
    const usage = await DailyUsage.findOne({ user: userId, date }).lean();
    if (!usage) throw new Error("Daily usage unavailable.");
    const amount = Math.min(requested, Math.max(0, config.DAILY_LEAD_LIMIT - usage.generatedLeads - usage.reservedLeads));
    if (amount === 0) return 0;
    const updated = await DailyUsage.findOneAndUpdate({
      user: userId, date,
      $expr: { $lte: [{ $add: ["$generatedLeads", "$reservedLeads", amount] }, config.DAILY_LEAD_LIMIT] },
    }, { $inc: { generatedLeads: amount, searchJobs: 1 } }, { new: true });
    if (updated) return amount;
  }
  throw Object.assign(new Error("Search quota is busy. Try again."), { statusCode: 429 });
}
module.exports = { grantFreeResults };
