import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import backendApi from "../api/backendApi";

const ACTIVE = [
  "pending",
  "running",
  "cancelling",
];

const getError = (err, fallback) =>
  err.response?.data?.message ||
  err.message ||
  fallback;

export default function useFreeSearchJob() {
  const [job, setJob] = useState(null);
  const [results, setResults] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  const busy = useRef(false);
  const generation = useRef(0);

  const jobId = job?._id;

  const isRunning = ACTIVE.includes(job?.status);

  // Check worker availability
  const checkAvailability = useCallback(async (signal) => {
    try {
      const { data } = await backendApi.get(
        "/free-search-jobs/availability",
        { signal }
      );

      if (!signal?.aborted) {
        setAvailability(data);
      }

      return data;
    } catch (err) {
      if (!signal?.aborted) {
        setAvailability({
          ready: false,
          reason: getError(
            err,
            "Free search worker unavailable."
          ),
        });
      }

      return null;
    }
  }, []);

  // Restore active search after page refresh
  useEffect(() => {
    const controller = new AbortController();

    checkAvailability(controller.signal);

    backendApi
      .get("/free-search-jobs/history", {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (
          controller.signal.aborted ||
          generation.current !== 0
        ) {
          return;
        }

        const active = (data.jobs || []).find(
          item => ACTIVE.includes(item.status)
        );

        if (active) {
          setJob(current => current || active);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            getError(err, "Unable to restore search.")
          );
        }
      });

    return () => controller.abort();
  }, [checkAvailability]);

  // Live progress and results
  useEffect(() => {
    if (!jobId) return;

    const controller = new AbortController();
    const epoch = generation.current;

    let timer;

    const valid = () =>
      !controller.signal.aborted &&
      generation.current === epoch;

    async function poll() {
      try {
        const { data } = await backendApi.get(
          `/free-search-jobs/${jobId}`,
          { signal: controller.signal }
        );

        if (!valid()) return;

        if (!data.success || !data.job?._id) {
          throw new Error(
            data.message || "Invalid search response."
          );
        }

        setJob(data.job);

        setResults(
          Array.isArray(data.leads)
            ? data.leads
            : []
        );

        setError("");

        if (ACTIVE.includes(data.job.status)) {
          timer = setTimeout(poll, 3000);
        }
      } catch (err) {
        if (!valid()) return;

        setError(
          getError(err, "Unable to refresh progress.")
        );

        if (
          ![401, 403, 404].includes(
            err.response?.status
          )
        ) {
          timer = setTimeout(poll, 5000);
        }
      }
    }

    poll();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [jobId, revision]);

  // Start automatic search
  const startJob = async (payload) => {
    if (busy.current || isRunning) return;

    busy.current = true;
    generation.current++;

    setLoading(true);
    setError("");
    setResults([]);
    setJob(null);

    try {
      const worker = await checkAvailability();

      if (worker?.ready !== true) {
        throw new Error(
          worker?.reason ||
          "Free search worker unavailable."
        );
      }

      const { data } = await backendApi.post(
        "/free-search-jobs",
        payload
      );

      if (!data.success || !data.job?._id) {
        throw new Error(
          data.message || "Unable to start search."
        );
      }

      setJob(data.job);

      return data.job;

    } catch (err) {
      // Recover an already active search
      if (err.response?.status === 409) {
        try {
          const { data } = await backendApi.get(
            "/free-search-jobs/history"
          );

          const active = (data.jobs || []).find(
            item => ACTIVE.includes(item.status)
          );

          if (active) {
            setJob(active);
            return active;
          }
        } catch {
          // Show original error below
        }
      }

      setError(
        getError(err, "Unable to start free search.")
      );

      return null;

    } finally {
      busy.current = false;
      setLoading(false);
      setRevision(value => value + 1);
    }
  };

  // Cancel background search
  const cancelJob = async () => {
    if (
      !jobId ||
      !isRunning ||
      busy.current ||
      job.status === "cancelling"
    ) {
      return;
    }

    busy.current = true;
    generation.current++;

    setLoading(true);
    setError("");

    try {
      const { data } = await backendApi.patch(
        `/free-search-jobs/${jobId}/cancel`
      );

      if (data.job?._id) {
        setJob(data.job);
      }

    } catch (err) {
      setError(
        getError(err, "Unable to cancel search.")
      );

    } finally {
      busy.current = false;
      setLoading(false);
      setRevision(value => value + 1);
    }
  };

  // Reset completed search
  const resetJob = () => {
    if (isRunning || busy.current) return;

    generation.current++;

    setJob(null);
    setResults([]);
    setError("");
  };

  const refreshJob = () => {
    setRevision(value => value + 1);
  };

  return {
    job,
    results,
    availability,
    loading,
    error,
    isRunning,
    blocksNewSearch: isRunning || loading,
    startJob,
    cancelJob,
    resetJob,
    refreshJob,
    checkAvailability,
  };
}