
import { useState, useRef, useEffect } from "react";
import useSearch from "../hooks/useSearch";
import useCountries from "../hooks/useCountries";
import useCities from "../hooks/useCities";
import backendApi from "../api/backendApi";

// Pagination defaults
const DEFAULT_LIMIT = 20;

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
        className={`flex w-full items-center justify-between rounded-lg border border-blue-200 bg-white px-4 py-3 text-left text-sm ${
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
                className={`w-full px-4 py-3 text-left text-sm hover:bg-blue-50 ${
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
    resetFilters,
  } = useSearch({
    country: "",
    city: "",
    niche: "",
  });

  const {
    countries,
    loading: countriesLoading,
    error: countriesError,
    retryCountries,
  } = useCountries();

  const {
    cities,
    loading: citiesLoading,
    error: citiesError,
  } = useCities(filters.country);

  const [leads, setLeads] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Add Lead state
  const [savingLeadId, setSavingLeadId] = useState("");
  const [saveMessages, setSaveMessages] = useState({});

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });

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
    handleFilterChange("city", "");
    setLeads([]);
    setSearched(false);
    setCurrentPage(1);
    setError("");
    setSaveMessages({});
  };

  // Fetch Leads with Pagination
  const fetchLeads = async (page = 1) => {
    const token = sessionStorage.getItem("leadFinderToken");

    if (!token) {
      setError("Authentication token not found. Please login again.");
      setSearched(true);
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSearched(true);

      const response = await backendApi.get("/google-places", {
        params: {
          country: filters.country,
          city: filters.city,
          niche: filters.niche,
          page,
          limit: DEFAULT_LIMIT,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setLeads(response.data.data || []);

      setPagination(
        response.data.pagination || {
          page,
          limit: DEFAULT_LIMIT,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        }
      );

      setCurrentPage(page);
    } catch (err) {
      console.error("OpenStreetMap Search Error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to search businesses. Please try again."
      );

      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  // Search Submit
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!filters.country || !filters.city || !filters.niche) {
      setError("Please select country, city and business niche.");
      setSearched(true);
      return;
    }

    setCurrentPage(1);
    setLeads([]);
    setSaveMessages({});
    await fetchLeads(1);
  };

  // Change Page
  const handlePageChange = (page) => {
    if (
      page < 1 ||
      page > pagination.totalPages ||
      page === currentPage ||
      loading
    ) {
      return;
    }

    fetchLeads(page);
  };

  // Reset Filters
  const handleReset = () => {
    resetFilters();
    setSearched(false);
    setLeads([]);
    setError("");
    setCurrentPage(1);
    setSaveMessages({});

    setPagination({
      page: 1,
      limit: DEFAULT_LIMIT,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    });
  };

  // Get Map Link
  const getMapLink = (place) => {
    if (place.mapLink) {
      try {
        const url = new URL(place.mapLink);

        if (
          url.protocol === "https:" &&
          url.hostname === "www.openstreetmap.org"
        ) {
          return url.href;
        }
      } catch {
        // Use coordinates below if mapLink is invalid
      }
    }

    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);

    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    ) {
      return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
    }

    return "";
  };

  // Save Business as Lead
  const handleAddLead = async (place, index) => {
    const leadKey = String(
      place.id || `${place.name || "business"}-${index}`
    );

    const token = sessionStorage.getItem("leadFinderToken");

    if (!token) {
      setSaveMessages((previous) => ({
        ...previous,
        [leadKey]: {
          type: "error",
          text: "Please login again. Authentication token not found.",
        },
      }));
      return;
    }

    try {
      setSavingLeadId(leadKey);

      setSaveMessages((previous) => ({
        ...previous,
        [leadKey]: null,
      }));

      const latitude = Number(place.latitude);
      const longitude = Number(place.longitude);

      const payload = {
        name: place.name || "",
        country: filters.country,
        city: filters.city,
        niche: filters.niche,
        address: place.address || "",
        phone: place.phone || "",
        website: place.website || "",
        latitude: Number.isFinite(latitude) ? latitude : null,
        longitude: Number.isFinite(longitude) ? longitude : null,
        mapLink: getMapLink(place),
        osmId: place.id ? String(place.id) : "",
      };

      await backendApi.post("/leads", payload, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setSaveMessages((previous) => ({
        ...previous,
        [leadKey]: {
          type: "success",
          text: "Lead saved successfully!",
        },
      }));
    } catch (err) {
      console.error("Save Lead Error:", err);

      const isDuplicate = err.response?.status === 409;

      setSaveMessages((previous) => ({
        ...previous,
        [leadKey]: {
          type: isDuplicate ? "warning" : "error",
          text: isDuplicate
            ? "This business is already saved in My Leads."
            : err.response?.data?.message ||
              "Unable to save this lead. Please try again.",
        },
      }));
    } finally {
      setSavingLeadId("");
    }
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
            Find businesses using OpenStreetMap.
          </p>
        </div>

        {/* Countries Loading */}
        {countriesLoading && (
          <div className="mb-6 rounded-lg border border-blue-100 bg-white p-4 text-[#071B49]">
            Loading countries, please wait...
          </div>
        )}

        {/* Countries Error */}
        {countriesError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="font-semibold text-red-600">
              {countriesError}
            </p>

            <button
              type="button"
              onClick={retryCountries}
              className="mt-3 rounded-lg bg-[#071B49] px-5 py-2 font-semibold text-white"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Search Form */}
        <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm md:p-8">
          <h2 className="mb-6 text-xl font-bold text-[#071B49]">
            Search Filters
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">

              <CustomDropdown
                label="Select Country"
                value={filters.country}
                placeholder="Select Country"
                options={countries.map((item) => item.country)}
                disabled={countriesLoading || !!countriesError}
                onChange={handleCountryChange}
              />

              <CustomDropdown
                label="Select City"
                value={filters.city}
                placeholder={
                  !filters.country
                    ? "Select Country First"
                    : citiesLoading
                    ? "Loading Cities..."
                    : "Select City"
                }
                options={cities}
                disabled={
                  !filters.country ||
                  citiesLoading ||
                  !!citiesError ||
                  cities.length === 0
                }
                onChange={(value) =>
                  handleFilterChange("city", value)
                }
              />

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

            {/* Cities Loading / Error */}
            {citiesLoading && (
              <p className="mt-3 text-sm text-blue-600">
                Loading cities, please wait...
              </p>
            )}

            {citiesError && (
              <p className="mt-3 text-sm text-red-600">
                {citiesError}
              </p>
            )}

            {/* Buttons */}
            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="submit"
                disabled={
                  loading ||
                  countriesLoading ||
                  !!countriesError ||
                  citiesLoading
                }
                className="rounded-lg bg-[#071B49] px-7 py-3 font-semibold text-white transition hover:bg-[#123B7A] disabled:opacity-50"
              >
                {loading ? "Searching..." : "Search Leads"}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-[#071B49] bg-white px-7 py-3 font-semibold text-[#071B49] hover:bg-blue-50"
              >
                Reset Filters
              </button>
            </div>
          </form>
        </div>

        {/* Search Results */}
        {searched && (
          <div className="mt-8">

            <div className="mb-5">
              <h2 className="text-xl font-bold text-[#071B49]">
                OpenStreetMap Results
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {pagination.total} businesses found
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600">
                {error}
              </div>
            )}

            {/* Loading */}
            {loading && (
              <div className="rounded-lg border border-blue-100 bg-white p-6 text-center text-[#071B49]">
                Loading businesses...
              </div>
            )}

            {/* Business Cards */}
            {!loading && !error && leads.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {leads.map((place, index) => {
                    const mapLink = getMapLink(place);
                    const leadKey = String(
                      place.id || `${place.name || "business"}-${index}`
                    );

                    const saveMessage = saveMessages[leadKey];

                    return (
                      <div
                        key={leadKey}
                        className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm transition hover:shadow-md"
                      >
                        <h3 className="text-lg font-bold text-[#071B49]">
                          {place.name || "Business Name Unavailable"}
                        </h3>

                        <div className="mt-4 space-y-3 text-sm text-gray-600">

                          <p>
                            <strong className="text-[#071B49]">
                              Address:
                            </strong>{" "}
                            {place.address || "Address not listed"}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              Country:
                            </strong>{" "}
                            {filters.country}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              City:
                            </strong>{" "}
                            {filters.city}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              Niche:
                            </strong>{" "}
                            {filters.niche}
                          </p>

                          {place.phone && (
                            <p>
                              <strong className="text-[#071B49]">
                                Phone:
                              </strong>{" "}
                              {place.phone}
                            </p>
                          )}

                          {place.website && (
                            <p>
                              <strong className="text-[#071B49]">
                                Website:
                              </strong>{" "}
                              <a
                                href={place.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="break-all text-blue-600 hover:underline"
                              >
                                {place.website}
                              </a>
                            </p>
                          )}

                          <p>
                            <strong className="text-[#071B49]">
                              Location:
                            </strong>{" "}
                            {place.latitude}, {place.longitude}
                          </p>

                          {mapLink && (
                            <div className="border-t border-blue-100 pt-4">
                              <a
                                href={mapLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center rounded-lg bg-[#071B49] px-5 py-2.5 font-semibold text-white transition hover:bg-[#123B7A]"
                              >
                                View Map
                                <span className="ml-2">↗</span>
                              </a>
                            </div>
                          )}

                          {/* Add Lead Button */}
                          <div className="border-t border-blue-100 pt-4">
                            <button
                              type="button"
                              onClick={() => handleAddLead(place, index)}
                              disabled={savingLeadId === leadKey}
                              className="rounded-lg bg-[#071B49] px-5 py-2.5 font-semibold text-white transition hover:bg-[#123B7A] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {savingLeadId === leadKey
                                ? "Saving..."
                                : "Add Lead"}
                            </button>

                            {saveMessage && (
                              <p
                                className={`mt-2 text-sm font-medium ${
                                  saveMessage.type === "success"
                                    ? "text-green-600"
                                    : saveMessage.type === "warning"
                                    ? "text-amber-600"
                                    : "text-red-600"
                                }`}
                              >
                                {saveMessage.text}
                              </p>
                            )}
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {pagination.totalPages > 1 && (
                  <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-xl border border-blue-100 bg-white p-5 sm:flex-row">

                    <p className="text-sm font-medium text-[#071B49]">
                      Page {currentPage} of {pagination.totalPages}
                      <span className="ml-2 text-gray-500">
                        ({pagination.total} total leads)
                      </span>
                    </p>

                    <div className="flex flex-wrap items-center gap-2">

                      <button
                        type="button"
                        onClick={() =>
                          handlePageChange(currentPage - 1)
                        }
                        disabled={
                          loading || !pagination.hasPrevPage
                        }
                        className="rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold text-[#071B49] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Previous
                      </button>

                      <span className="rounded-lg bg-[#071B49] px-4 py-2 text-sm font-bold text-white">
                        {currentPage}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          handlePageChange(currentPage + 1)
                        }
                        disabled={
                          loading || !pagination.hasNextPage
                        }
                        className="rounded-lg bg-[#071B49] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123B7A] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                      </button>

                    </div>
                  </div>
                )}
              </>
            )}

            {/* No Results */}
            {!loading && !error && leads.length === 0 && (
              <div className="rounded-xl border border-blue-100 bg-white p-8 text-center">
                <h3 className="text-lg font-semibold text-[#071B49]">
                  No Businesses Found
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  No businesses were returned for your selected filters.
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
