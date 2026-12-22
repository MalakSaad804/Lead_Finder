import { useCallback, useEffect, useRef, useState } from "react";
import backendApi from "../api/backendApi";

const ACTIVE = ["pending", "running"];
const RESUMABLE = ["failed", "cancelled", "paused"];
const message = (error, fallback) => error.response?.data?.message || error.message || fallback;

export default function useSearchJob() {
  const [job, setJob] = useState(null);
  const [results, setResults] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const busy = useRef(false);
  const generation = useRef(0);
  const jobId = job?._id;
  const isRunning = ACTIVE.includes(job?.status);
  // A queued job cannot block interactive searches when the worker is unavailable.
  // A truly running job still requires cancellation/completion before replacement.
  const blocksNewSearch = isRunning && (job?.status !== "pending" || availability?.ready !== false);

  const refreshHistory = useCallback(async (signal) => {
    try {
      const { data } = await backendApi.get("/search-jobs", { signal });
      if (!signal?.aborted) {
        setJobs(data.searchJobs || []);
        setHistoryError("");
      }
      return data.searchJobs || [];
    } catch (err) {
      if (!signal?.aborted) setHistoryError(message(err, "Unable to load search history."));
      return [];
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const availabilityRequest = backendApi.get("/search-jobs/availability", { signal: controller.signal })
      .then(({ data }) => data.data)
      .catch(() => ({
        ready: false, reason: "Background search availability could not be verified.",
      }));
    availabilityRequest.then(state => {
      if (!controller.signal.aborted) setAvailability(state);
    });
    Promise.all([refreshHistory(controller.signal), availabilityRequest]).then(([history, state]) => {
      if (controller.signal.aborted || generation.current !== 0) return;
      const active = history.find(item =>
        item.status === "running" || (item.status === "pending" && state?.ready === true)
      );
      if (active) setJob(current => current || active);
    });
    return () => controller.abort();
  }, [refreshHistory]);

  // Refresh results during processing, not only when the job finishes.
  useEffect(() => {
    if (!jobId) return;
    const controller = new AbortController();
    const epoch = generation.current;
    let timer;
    const valid = () => !controller.signal.aborted && generation.current === epoch;
    async function poll() {
      try {
        const [status, result] = await Promise.all([
          backendApi.get(`/search-jobs/${jobId}`, { signal: controller.signal }),
          backendApi.get(`/search-jobs/${jobId}/results`, { signal: controller.signal }),
        ]);
        if (!valid()) return;
        const updated = status.data.searchJob;
        setJob(updated);
        setResults(result.data.data || []);
        setJobs(list => [updated, ...list.filter(value => value._id !== updated._id)]);
        setError("");
        if (ACTIVE.includes(updated.status) && (updated.status !== "pending" || availability?.ready !== false)) timer = setTimeout(poll, 3000);
      } catch (err) {
        if (!valid()) return;
        setError(message(err, "Unable to refresh search progress."));
        if (blocksNewSearch && ![401, 403, 404].includes(err.response?.status)) timer = setTimeout(poll, 5000);
      }
    }
    poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [jobId, isRunning, revision, availability?.ready, blocksNewSearch]);

  async function perform(operation, fallback, preserveResults = true) {
    if (busy.current) return;
    busy.current = true;
    generation.current++;
    setLoading(true);
    setError("");
    try {
      const { data } = await operation();
      const updated = data.searchJob;
      if (!updated?._id) throw new Error("Invalid search job response.");
      if (!preserveResults) setResults([]);
      setJob(updated);
      setJobs(list => [updated, ...list.filter(value => value._id !== updated._id)]);
      return updated;
    } catch (err) {
      setError(message(err, fallback));
    } finally {
      busy.current = false;
      setLoading(false);
      setRevision(value => value + 1);
    }
  }

  const startJob = payload => {
    if (isRunning || busy.current || availability?.ready !== true) return;
    return perform(() => backendApi.post("/search-jobs", payload), "Unable to start search.", false);
  };
  const cancelJob = () => {
    if (!jobId || (!isRunning && job.status !== "paused")) return;
    return perform(() => backendApi.put(`/search-jobs/${jobId}/cancel`), "Unable to cancel search.");
  };
  const retryJob = () => {
    if (!jobId || !RESUMABLE.includes(job.status) || busy.current) return;
    return perform(() => backendApi.post(`/search-jobs/${jobId}/retry`), "Unable to resume search.");
  };
  const openJob = id => {
    if (busy.current || id === jobId) return;
    return perform(() => backendApi.get(`/search-jobs/${id}`), "Unable to reopen search.", false);
  };
  const resetJob = () => {
    if (blocksNewSearch || busy.current) return;
    generation.current++;
    setJob(null);
    setResults([]);
    setError("");
  };
  return { job, results, jobs, availability, historyError, refreshHistory, openJob,
    loading, error, isRunning, blocksNewSearch, startJob, cancelJob, retryJob, resetJob };
}
