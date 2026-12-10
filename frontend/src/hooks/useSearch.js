
import { useState } from "react";

function useSearch(leadsData = []) {
  // Ensure leadsData is always an Array
  const safeLeadsData = Array.isArray(leadsData)
    ? leadsData
    : [];

  // Search Filters
  const [filters, setFilters] = useState({
    country: "",
    city: "",
    niche: "",
  });

  // Handle Filter Changes
  const handleFilterChange = (name, value) => {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "country" ? { city: "" } : {}),
    }));
  };

  // Filter Leads Safely
  const filteredData = safeLeadsData.filter((lead) => {
    const countryMatch =
      !filters.country || lead.country === filters.country;

    const cityMatch =
      !filters.city || lead.city === filters.city;

    const nicheMatch =
      !filters.niche || lead.niche === filters.niche;

    return countryMatch && cityMatch && nicheMatch;
  });

  // Reset Filters
  const resetFilters = () => {
    setFilters({
      country: "",
      city: "",
      niche: "",
    });
  };

  return {
    filters,
    handleFilterChange,
    filteredData,
    resetFilters,
  };
}

export default useSearch;
