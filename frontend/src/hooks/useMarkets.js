import { useState, useEffect, useCallback } from "react";
import backendApi from "../api/backendApi";

export default function useMarkets() {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const retryCountries = useCallback(() => {
    setRetryCount((previous) => previous + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchMarkets = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await backendApi.get(
          "/markets",
          {
            signal: controller.signal,
          }
        );

        if (
          response.data?.success !== true ||
          !Array.isArray(response.data?.data)
        ) {
          throw new Error("Invalid markets response.");
        }

        if (controller.signal.aborted) return;

        setCountries(response.data.data);

      } catch (err) {
        if (controller.signal.aborted) return;

        setCountries([]);

        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load supported countries."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchMarkets();

    return () => controller.abort();

  }, [retryCount]);

  return {
    countries,
    loading,
    error,
    retryCountries,
  };
}
