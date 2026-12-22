// A unique claim token prevents cancelled/resumed jobs from being written by a stale worker.
const activeJobFilter = (job) => {
  if (!job.workerToken) throw new Error("Worker claim token required.");
  return ({
  _id: job._id,
  user: job.user,
  status: "running",
  workerToken: job.workerToken,
  });
};

const targetProgress = (qualified, requested) =>
  Math.min(100, Math.floor(100 * qualified / Math.max(1, requested)));

module.exports = { activeJobFilter, targetProgress };
