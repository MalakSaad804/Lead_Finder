
import { useState, useRef, useEffect } from "react";
import useSearch from "../hooks/useSearch";
import useCountries from "../hooks/useCountries";

// Sample Leads Data
const leadsData = [
  {
    id: 1,
    name: "ABC Restaurant",
    country: "Pakistan",
    city: "Islamabad",
    niche: "Restaurant",
    email: "abc@restaurant.com",
    status: "Hot Lead",
  },
  {
    id: 2,
    name: "Tech Solutions",
    country: "Pakistan",
    city: "Lahore",
    niche: "Software House",
    email: "info@techsolutions.com",
    status: "New Lead",
  },
  {
    id: 3,
    name: "City Hospital",
    country: "India",
    city: "Delhi",
    niche: "Hospital",
    email: "contact@cityhospital.com",
    status: "Qualified",
  },
  {
    id: 4,
    name: "Dream Properties",
    country: "United States",
    city: "New York",
    niche: "Real Estate",
    email: "info@dreamproperties.com",
    status: "Hot Lead",
  },
  {
    id: 5,
    name: "Food Corner",
    country: "Pakistan",
    city: "Karachi",
    niche: "Restaurant",
    email: "hello@foodcorner.com",
    status: "New Lead",
  },
];

// Custom Dropdown Component
function CustomDropdown({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="mb-2 block text-sm font-semibold text-[#071B49]">
        {label}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-between rounded-lg border border-blue-200 bg-white px-4 py-3 text-left text-sm transition
          ${
            disabled
              ? "cursor-not-allowed bg-gray-100 text-gray-400"
              : "text-[#071B49] hover:border-[#071B49]"
          }`}
      >
        <span>{value || placeholder}</span>
        <span className="text-xs">▼</span>
      </button>

      {open && !disabled && (
        <div className="absolute z-50 mt-2 max-h-56 w-full overflow-y-auto rounded-lg border border-blue-200 bg-white shadow-lg">
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="w-full px-4 py-3 text-left text-sm text-gray-500 hover:bg-blue-50"
          >
            {placeholder}
          </button>

          {options.length > 0 ? (
            options.map((option, index) => (
              <button
                key={`${option}-${index}`}
                type="button"
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={`w-full px-4 py-3 text-left text-sm transition hover:bg-blue-50
                  ${
                    value === option
                      ? "bg-[#071B49] text-white hover:bg-[#123B7A]"
                      : "text-[#071B49]"
                  }`}
              >
                {option}
              </button>
            ))
          ) : (
            <p className="px-4 py-3 text-sm text-gray-400">
              No options available
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Search() {
  const {
    filters,
    handleFilterChange,
    filteredData,
    resetFilters,
  } = useSearch(leadsData);

  const {
    countries,
    loading: countriesLoading,
    error: countriesError,
    retryCountries,
  } = useCountries();

  const [searched, setSearched] = useState(false);

  // Get cities of selected country
  const selectedCountry = countries.find(
    (item) => item.country === filters.country
  );

  const cities = selectedCountry?.cities || [];

  // Business Niches
  const niches = [
    "Restaurant",
    "Real Estate",
    "Software House",
    "Clothing Store",
    "Hospital",
  ];

  // Country Change
  const handleCountryChange = (value) => {
    handleFilterChange("country", value);

    // Clear previously selected city
    handleFilterChange("city", "");
  };

  // Search Button
  const handleSubmit = (e) => {
    e.preventDefault();
    setSearched(true);
  };

  // Reset Button
  const handleReset = () => {
    resetFilters();
    setSearched(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* Page Heading */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#071B49]">
            Search Leads
          </h1>

          <p className="mt-2 text-gray-600">
            Find business leads by country, city and business niche.
          </p>
        </div>

        {/* Loading State */}
        {countriesLoading && (
          <div className="mb-6 flex items-center gap-3 rounded-lg border border-blue-100 bg-white p-4 text-[#071B49]">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-blue-200 border-t-[#071B49]"></div>

            <p className="font-medium">
              Loading countries, please wait...
            </p>
          </div>
        )}

        {/* Error State */}
        {countriesError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="font-semibold text-red-600">
              {countriesError}
            </p>

            <button
              type="button"
              onClick={retryCountries}
              className="mt-3 rounded-lg bg-[#071B49] px-5 py-2 font-semibold text-white transition hover:bg-[#123B7A]"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Search Filter Form */}
        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm md:p-8">
          <h2 className="mb-6 text-xl font-bold text-[#071B49]">
            Search Filters
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">

              {/* Country */}
              <CustomDropdown
                label="Select Country"
                value={filters.country}
                placeholder="Select Country"
                options={countries.map((item) => item.country)}
                disabled={countriesLoading || !!countriesError}
                onChange={handleCountryChange}
              />

              {/* City */}
              <CustomDropdown
                label="Select City"
                value={filters.city}
                placeholder="Select City"
                options={cities}
                disabled={
                  !filters.country ||
                  countriesLoading ||
                  !!countriesError ||
                  cities.length === 0
                }
                onChange={(value) =>
                  handleFilterChange("city", value)
                }
              />

              {/* Business Niche */}
              <CustomDropdown
                label="Business Niche"
                value={filters.niche}
                placeholder="Select Business Niche"
                options={niches}
                onChange={(value) =>
                  handleFilterChange("niche", value)
                }
              />
            </div>

            {/* Buttons */}
            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="submit"
                disabled={countriesLoading || !!countriesError}
                className="rounded-lg bg-[#071B49] px-7 py-3 font-semibold text-white transition hover:bg-[#123B7A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Search Leads
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-[#071B49] bg-white px-7 py-3 font-semibold text-[#071B49] transition hover:bg-blue-50"
              >
                Reset Filters
              </button>
            </div>
          </form>
        </div>

        {/* Search Results */}
        {searched && (
          <div className="mt-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#071B49]">
                  Search Results
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {filteredData.length} leads found
                </p>
              </div>
            </div>

            {filteredData.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {filteredData.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold text-[#071B49]">
                        {lead.name}
                      </h3>

                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#071B49]">
                        {lead.status}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-sm text-gray-600">
                      <p>
                        <span className="font-semibold text-[#071B49]">
                          Email:
                        </span>{" "}
                        {lead.email}
                      </p>

                      <p>
                        <span className="font-semibold text-[#071B49]">
                          Country:
                        </span>{" "}
                        {lead.country}
                      </p>

                      <p>
                        <span className="font-semibold text-[#071B49]">
                          City:
                        </span>{" "}
                        {lead.city}
                      </p>

                      <p>
                        <span className="font-semibold text-[#071B49]">
                          Niche:
                        </span>{" "}
                        {lead.niche}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-blue-100 bg-white p-8 text-center">
                <h3 className="text-lg font-semibold text-[#071B49]">
                  No Leads Found
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  No leads match your selected filters. Try different filters.
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default Search;
