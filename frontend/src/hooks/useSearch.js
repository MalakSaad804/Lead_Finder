import { useState } from "react";

// Initial Search Filters
const getInitialFilters = () => ({
  country: "",
  city: "",
  cityIds: [],
  allCities: false,
  admin1: "",
  niche: "",
});

function useSearch(leadsData = []) {
  const safeLeadsData = Array.isArray(leadsData)
    ? leadsData
    : [];

  // Search Filters
  const [filters, setFilters] = useState(
    getInitialFilters
  );

  // Handle Filter Changes
  const handleFilterChange = (name, value) => {
    setFilters((previous) => ({
      ...previous,

      [name]: value,

      ...(name === "country"
        ? {
            city: "",
            cityIds: [],
            allCities: false,
            admin1: "",
            niche: "",
          }
        : {}),
    }));
  };

  // Select or Unselect Individual City
  const toggleCity = (cityId) => {
    const id = Number(cityId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return;
    }

    setFilters((previous) => {
      const exists = previous.cityIds.includes(id);

      return {
        ...previous,

        cityIds: exists
          ? previous.cityIds.filter(
              (item) => item !== id
            )
          : [...previous.cityIds, id],

        allCities: false,
      };
    });
  };

  // Select All Cities
  const selectAllCities = (cityRecords = []) => {
    if (!Array.isArray(cityRecords)) return;

    const cityIds = [
      ...new Set(
        cityRecords
          .map((city) => Number(city.geonameId))
          .filter(
            (id) =>
              Number.isSafeInteger(id) && id > 0
          )
      ),
    ];

    setFilters((previous) => ({
      ...previous,
      cityIds,
      allCities: cityIds.length > 0,
    }));
  };

  // Clear Selected Cities
  const clearCities = () => {
    setFilters((previous) => ({
      ...previous,
      city: "",
      cityIds: [],
      allCities: false,
    }));
  };

  // Filter Leads Safely
  const filteredData = safeLeadsData.filter(
    (lead) => {
      const countryMatch =
        !filters.country ||
        lead.country === filters.country;

      const cityMatch =
        filters.cityIds.length > 0
          ? filters.cityIds.includes(
              Number(lead.geonameId)
            )
          : !filters.city ||
            lead.city === filters.city;

      const nicheMatch =
        !filters.niche ||
        lead.niche === filters.niche;

      return (
        countryMatch &&
        cityMatch &&
        nicheMatch
      );
    }
  );

  // Reset All Filters
  const resetFilters = () => {
    setFilters(getInitialFilters());
  };

  return {
    filters,
    handleFilterChange,
    toggleCity,
    selectAllCities,
    clearCities,
    filteredData,
    resetFilters,

    selectedCitiesCount: filters.cityIds.length,
  };
}

export default useSearch;
