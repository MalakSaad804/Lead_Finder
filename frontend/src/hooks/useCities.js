import { useState, useEffect } from "react";
import backendApi from "../api/backendApi";

function useCities(country) {
  const [cities, setCities] = useState([]);
  const [cityRecords, setCityRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!country) {
      setCities([]);
      setCityRecords([]);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchCities = async () => {
      try {
        setLoading(true);
        setError("");
        setCities([]);
        setCityRecords([]);

        // Get Country Code from Market API
        const marketResponse = await backendApi.get(
          "/markets",
          {
            signal: controller.signal,
          }
        );

        const markets = marketResponse.data?.data || [];

        const market = markets.find(
          (item) =>
            item.country === country ||
            item.countryCode === country
        );

        if (!market) {
          throw new Error("Selected country is not available.");
        }

        const countryCode = market.countryCode;

        let page = 1;
        let hasNextPage = true;

        const allCities = [];

        // Retrieve All City Catalog Pages
        while (hasNextPage) {
          const response = await backendApi.get(
            `/markets/${countryCode}/cities`,
            {
              params: {
                page,
                limit: 200,
              },

              signal: controller.signal,
            }
          );

          if (
            response.data?.success !== true ||
            !Array.isArray(response.data?.data)
          ) {
            throw new Error("Invalid city catalog response.");
          }

          allCities.push(...response.data.data);

          hasNextPage = Boolean(
            response.data.pagination?.hasNextPage
          );

          page++;
        }

        if (controller.signal.aborted) return;

        const uniqueCities = Array.from(
          new Map(
            allCities.map((city) => [
              city.geonameId,
              city,
            ])
          ).values()
        );

        setCityRecords(uniqueCities);

        // Preserve Existing Single-City Dropdown
        setCities(
          [...new Set(
            uniqueCities.map((city) => city.name)
          )].sort((a, b) => a.localeCompare(b))
        );

      } catch (err) {
        if (controller.signal.aborted) return;

        setCities([]);
        setCityRecords([]);

        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load cities."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchCities();

    return () => controller.abort();

  }, [country]);

  return {
    cities,
    cityRecords,
    loading,
    error,
  };
}

export default useCities;
