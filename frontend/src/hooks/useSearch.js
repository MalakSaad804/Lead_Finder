
import { useState } from "react";

function useSearch(leadsData) {
  // All search filters
  const [filters, setFilters] = useState({
    country: "",
    city: "",
    niche: "",
  });

  // Handle filter changes
  const handleFilterChange = (name, value) => {
    setFilters((previous) => ({
      ...previous,
      [name]: value,

      // Country change hone par city reset hogi
      ...(name === "country" ? { city: "" } : {}),
    }));
  };

  // Apply all selected filters
  const filteredData = leadsData.filter((lead) => {
    const countryMatch =
      !filters.country || lead.country === filters.country;

    const cityMatch =
      !filters.city || lead.city === filters.city;

    const nicheMatch =
      !filters.niche || lead.niche === filters.niche;

    return countryMatch && cityMatch && nicheMatch;
  });

  // Reset all filters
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
