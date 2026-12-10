
import { useState, useEffect } from "react";
import api from "../api/axios";

function useCities(country) {
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!country) {
      setCities([]);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let isActive = true;

    const fetchCities = async () => {
      setLoading(true);
      setError("");
      setCities([]);

      let lastError;

      // Maximum 3 attempts
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await api.post(
            "/countries/cities",
            { country },
            {
              timeout: 20000,
              signal: controller.signal,
            }
          );

          if (response.data.error) {
            throw new Error(
              response.data.msg || "Cities API failed"
            );
          }

          const cityList = response.data.data || [];

          if (isActive) {
            setCities([...new Set(cityList)].sort());
            setError("");
          }

          return;
        } catch (err) {
          if (
            err.code === "ERR_CANCELED" ||
            controller.signal.aborted
          ) {
            return;
          }

          lastError = err;

          if (attempt < 3) {
            await new Promise((resolve) =>
              setTimeout(resolve, 1000)
            );
          }
        }
      }

      if (isActive) {
        console.error("Cities API Error:", lastError);
        setError("Cities load nahi ho sakin. Please try again.");
      }
    };

    fetchCities().finally(() => {
      if (isActive) {
        setLoading(false);
      }
    });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [country]);

  return { cities, loading, error };
}

export default useCities;
