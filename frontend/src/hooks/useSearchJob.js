import { useState, useEffect, useRef } from "react";
import backendApi from "../api/backendApi";

const ACTIVE_STATUSES = ["pending", "running"];

function useSearchJob() {
  const [job, setJob] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const creatingRef = useRef(false);

  const jobId = job?._id;

  const isRunning = ACTIVE_STATUSES.includes(
    job?.status
  );

  // Create Search Job
  const startJob = async (payload) => {
    if (creatingRef.current || isRunning) return;

    creatingRef.current = true;

    try {
      setLoading(true);
      setError("");
      setResults([]);
      setJob(null);

      const response = await backendApi.post(
        "/search-jobs",
        payload
      );

      const createdJob = response.data.searchJob;

      if (!createdJob?._id) {
        throw new Error("Invalid search job response.");
      }

      setJob(createdJob);

      return createdJob;

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to start search."
      );

    } finally {
      creatingRef.current = false;
      setLoading(false);
    }
  };

  // Automatic Progress Polling
  useEffect(() => {
    if (!jobId || !isRunning) return;

    const controller = new AbortController();

    let timer;
    let stopped = false;

    const pollJob = async () => {
      try {
        const response = await backendApi.get(
          `/search-jobs/${jobId}`,
          { signal: controller.signal }
        );

        if (stopped) return;

        const updatedJob = response.data.searchJob;

        if (!updatedJob?._id) {
          throw new Error("Invalid job response.");
        }

        setJob(updatedJob);
        setError("");

        if (ACTIVE_STATUSES.includes(updatedJob.status)) {
          timer = setTimeout(pollJob, 3000);
        }

      } catch (err) {
        if (stopped) return;

        setError(
          err.response?.data?.message ||
          "Unable to refresh search progress."
        );

        if (err.response?.status !== 401) {
          timer = setTimeout(pollJob, 5000);
        }
      }
    };

    pollJob();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    };

  }, [jobId, isRunning]);

  // Load Qualified Results
  useEffect(() => {
    if (!jobId || isRunning) return;

    const controller = new AbortController();

    backendApi.get(
      `/search-jobs/${jobId}/results`,
      { signal: controller.signal }
    )
      .then((response) => {
        if (!controller.signal.aborted) {
          setResults(response.data.data || []);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Unable to load search results."
          );
        }
      });

    return () => controller.abort();

  }, [jobId, isRunning, job?.status]);

  // Cancel Active Search
  const cancelJob = async () => {
    if (!jobId || !isRunning) return;

    try {
      setError("");

      const response = await backendApi.put(
        `/search-jobs/${jobId}/cancel`
      );

      setJob(response.data.searchJob);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to cancel search."
      );
    }
  };

  // Retry Previous Search Job
  const retryJob = async () => {
    if (!jobId || isRunning || creatingRef.current) return;

    if (!["failed", "cancelled", "paused"].includes(job?.status)) {
      return;
    }

    creatingRef.current = true;

    try {
      setLoading(true);
      setError("");

      const response = await backendApi.post(
        `/search-jobs/${jobId}/retry`
      );

      const newJob = response.data.searchJob;

      if (!newJob?._id) {
        throw new Error("Invalid retry response.");
      }

      setResults([]);
      setJob(newJob);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to retry search."
      );

    } finally {
      creatingRef.current = false;
      setLoading(false);
    }
  };

  // Reset Finished Job
  const resetJob = () => {
    if (isRunning || creatingRef.current) return;

    setJob(null);
    setResults([]);
    setError("");
  };

  return {
    job,
    results,
    loading,
    error,
    isRunning,
    startJob,
    cancelJob,
    retryJob,
    resetJob,
  };
}

export default useSearchJob;

