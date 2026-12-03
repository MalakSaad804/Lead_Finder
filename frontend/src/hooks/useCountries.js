
import { useState, useEffect } from "react";
import api from "../api/axios";

function useCountries() {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const fetchCountries = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/countries", {
          signal: controller.signal,
        });

        if (response.data.error) {
          throw new Error("Countries API failed");
        }

        setCountries(response.data.data || []);
      } catch (err) {
        if (err.code === "ERR_CANCELED") return;

        console.error("Countries API Error:", err);

        setError("Unable to load countries. Please try again.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchCountries();

    return () => {
      controller.abort();
    };
  }, [retryCount]);

  // Retry API Request
  const retryCountries = () => {
    setRetryCount((previous) => previous + 1);
  };

  return {
    countries,
    loading,
    error,
    retryCountries,
  };
}

export default useCountries;
