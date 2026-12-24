import StatCard from "../Components/StatCard";
import { Search as SearchIcon, SlidersHorizontal, RotateCcw } from "lucide-react";
import LeadCountSelector from "../Components/LeadCountSelector";
import SearchJobProgress from "../Components/SearchJobProgress";
import ManualWebsiteInspection from "../Components/ManualWebsiteInspection";
import BusinessContactMap from "../Components/BusinessContactMap";
import { summarizeCardEvidence } from "../utils/businessPresentation";
import useSearchJob from "../hooks/useSearchJob";
import useFreeSearchJob from "../hooks/useFreeSearchJob";

import MultiCityDropdown from "../Components/MultiCityDropdown";

import { useState, useRef, useEffect } from "react";
import useSearch from "../hooks/useSearch";
import useMarkets from "../hooks/useMarkets";
import useCities from "../hooks/useCities";
import backendApi from "../api/backendApi";

const DEFAULT_LIMIT = 20;

const getInitialPagination = () => ({
  page: 1,
  limit: DEFAULT_LIMIT,
  nextPageToken: null,
  hasNextPage: false,
  hasPrevPage: false,
});

// Searchable Dropdown Component
function CustomDropdown({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);

  const optionsRef = useRef(null);
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);

  const filteredOptions = options.filter((option) =>
    String(option)
      .toLowerCase()
      .startsWith(searchTerm.trim().toLowerCase())
  );

  // Reset scrolling
  useEffect(() => {
    setIsScrolled(false);

    if (optionsRef.current) {
      optionsRef.current.scrollTop = 0;
    }
  }, [open, searchTerm, disabled]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setOpen(false);
        setSearchTerm("");
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  // Focus search input
  useEffect(() => {
    if (open && !disabled) {
      inputRef.current?.focus();
    }
  }, [open, disabled]);

  // Close dropdown when disabled
  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setSearchTerm("");
    }
  }, [disabled]);

  const handleSelect = (option) => {
    onChange(option);
    setOpen(false);
    setSearchTerm("");
  };

  return (
    <div
      ref={dropdownRef}
      className={`relative ${open ? "z-50" : "z-0"}`}
    >
      <label className="mb-2 block text-sm font-semibold text-[#071B49]">
        {label}
      </label>

      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => {
          setSearchTerm("");
          setOpen(!open);
        }}
        className="flex w-full items-center justify-between rounded-lg border border-blue-200 bg-white px-4 py-3 text-left text-sm text-[#071B49] disabled:opacity-50"
      >
        <span>{value || placeholder}</span>

        <span>{open ? "▲" : "▼"}</span>
      </button>

      {open && !disabled && (
        <div
          className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-blue-200 shadow-xl"
          style={{ backgroundColor: "#ffffff" }}
        >
          {/* Fixed Search Input */}
          <div
            className="border-b border-blue-100 p-3"
            style={{ backgroundColor: "#ffffff" }}
          >
            <input
              ref={inputRef}
              type="text"
              autoComplete="off"
              value={searchTerm}
              aria-label={`Search ${label}`}
              placeholder={`Search ${label
                .replace("Select ", "")
                .toLowerCase()}...`}
              onChange={(e) =>
                setSearchTerm(e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                  setSearchTerm("");
                }

                if (e.key === "Enter") {
                  e.preventDefault();

                  if (filteredOptions.length > 0) {
                    handleSelect(filteredOptions[0]);
                  }
                }
              }}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-3 text-sm text-[#071B49] outline-none focus:border-[#071B49]"
            />
          </div>

          {/* Scrollable Options */}
          <div className="relative">

            {/* Black Gradient and Blur */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-0 z-20 transition-opacity duration-200"
              style={{
                height: "32px",
                opacity: isScrolled ? 1 : 0,
                background:
                  "linear-gradient(to bottom, rgba(0,0,0,0.65), transparent)",
                backdropFilter: "blur(3px)",
                WebkitBackdropFilter: "blur(3px)",
                maskImage:
                  "linear-gradient(to bottom, black, transparent)",
              }}
            />

            <div
              ref={optionsRef}
              onScroll={(e) =>
                setIsScrolled(
                  e.currentTarget.scrollTop > 0
                )
              }
              className="max-h-56 overflow-y-auto overscroll-contain"
              style={{
                backgroundColor: "#ffffff",
                maxHeight: "224px",
                overflowY: "auto",
                overflowX: "hidden",
              }}
            >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, index) => (
                  <button
                    key={`${option}-${index}`}
                    type="button"
                    onClick={() =>
                      handleSelect(option)
                    }
                    className={`block w-full px-4 py-3 text-left text-sm ${
                      value === option
                        ? "bg-[#071B49] text-white"
                        : "bg-white text-[#071B49] hover:bg-blue-50"
                    }`}
                  >
                    {option}
                  </button>
                ))
              ) : (
                <p className="p-4 text-center text-sm text-gray-500">
                  No results found
                </p>
              )}
            </div>

          </div>

          {/* Options Counter */}
          <div className="border-t border-blue-100 bg-gray-50 px-4 py-2 text-xs text-gray-500">
            {filteredOptions.length} options available
          </div>
        </div>
      )}
    </div>
  );
}

// Main Search Page
function Search() {
  const {
    filters,
    handleFilterChange,
    toggleCity,
    selectAllCities,
    clearCities,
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
  } = useMarkets();

  const {
    cityRecords,
    loading: citiesLoading,
    error: citiesError,
  } = useCities(filters.country);

  // Search States
  const [leads, setLeads] = useState([]);
  const [inspectionTarget, setInspectionTarget] = useState(null);
  const [contactEvidence, setContactEvidence] = useState({});
  const [openMapKey, setOpenMapKey] = useState(null);
  const inspectionPanelRef = useRef(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Add Lead States
  const [savingLeadId, setSavingLeadId] = useState("");
  const [saveMessages, setSaveMessages] = useState({});

  // Google Places Pagination
  const [currentPage, setCurrentPage] = useState(1);

  const pageTokens = useRef({
    1: null,
  });

  const [pagination, setPagination] = useState(
    getInitialPagination
  );

  // Business Niches
  const selectedMarket = countries.find(
    (item) => item.country === filters.country
  );

  const niches = (selectedMarket?.niches || []).map(
    (item) => item.niche
  );

  // Clear Previous Results
  const clearSearchResults = () => {
    freeSearch.resetJob();
    setLeads([]);
    setOpenMapKey(null);
    setCurrentPage(1);
    setPagination(getInitialPagination());
    setSaveMessages({});

    pageTokens.current = {
      1: null,
    };
  };

  // Country Change
  const handleCountryChange = (value) => {
    handleFilterChange("country", value);
    handleFilterChange("city", "");
    handleFilterChange("niche", "");

    clearSearchResults();

    setSearched(false);
    setError("");
  };

  // Clear Results When City Selection Changes
  const resetCityResults = () => {
    clearSearchResults();
    setSearched(false);
    setError("");
  };

  // Toggle Individual City
  const handleToggleCity = (cityId) => {
    toggleCity(cityId);
    resetCityResults();
  };

  // Select All Cities
  const handleSelectAllCities = (records) => {
    selectAllCities(records);
    resetCityResults();
  };

  // Clear Selected Cities
  const handleClearCities = () => {
    clearCities();
    resetCityResults();
  };

  // Selected City Records
  const selectedCities = cityRecords.filter(
    (city) => filters.cityIds.includes(city.geonameId)
  );

  // Niche Change
  const handleNicheChange = (value) => {
    handleFilterChange("niche", value);

    clearSearchResults();

    setSearched(false);
    setError("");
  };

  // Fetch Google Places Businesses
  const fetchLeads = async (page = 1) => {
    const token = sessionStorage.getItem(
      "leadFinderToken"
    );

    if (!token) {
      clearSearchResults();

      setError(
        "Authentication token not found. Please login again."
      );

      setSearched(true);
      setLoading(false);

      return;
    }

    // Get Google Places Page Token
    const pageToken = pageTokens.current[page];

    if (page > 1 && !pageToken) {
      setError(
        "Pagination token is missing. Please search again."
      );

      return;
    }

    try {
      setLoading(true);
      setError("");
      setSearched(true);

      const params = {
        country: filters.country,
        city: selectedCities[0]?.name || "",
        niche: filters.niche,
        page,
        limit: DEFAULT_LIMIT,
      };

      if (pageToken) {
        params.pageToken = pageToken;
      }

      const response = await backendApi.get(
        "/google-places",
        {
          params,

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success === false) {
        throw new Error(
          response.data.message ||
            "Unable to search Google Places businesses."
        );
      }

      const businesses = Array.isArray(
        response.data.data
      )
        ? response.data.data
        : [];

      const paginationData =
        response.data.pagination || {};

      const nextPageToken =
        paginationData.nextPageToken || null;

      // Save token for next page
      if (nextPageToken) {
        pageTokens.current[page + 1] =
          nextPageToken;
      } else {
        delete pageTokens.current[page + 1];
      }

      setLeads(businesses);

      setCurrentPage(page);

      setPagination({
        page,

        limit: DEFAULT_LIMIT,

        nextPageToken,

        hasNextPage: Boolean(nextPageToken),

        hasPrevPage: page > 1,
      });

    } catch (err) {
      console.error(
        "Google Places Search Error:",
        err.response?.status || err.message
      );

      clearSearchResults();

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to search businesses. Please try again."
      );

    } finally {
      setLoading(false);
    }
  };

  // Search Submit
  const [requestedLeads, setRequestedLeads] = useState(50);

  const [advancedFilters, setAdvancedFilters] = useState({
    websiteRequired: false,
    whatsappConfirmedOnly: true,
    manualWhatsAppOnly: false,
    manualWhatsAppClaimOnly: false,
    noKnownChatWidgetOnly: false,
    withoutChatbotOnly: false,
    excludePreviouslyExported: true,
  });

  const handleAdvancedFilter = (name, value) => {
    setAdvancedFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const [freeMode, setFreeMode] = useState(true);
  const [freeLimit, setFreeLimit] = useState(10);
  const [backgroundMode, setBackgroundMode] = useState(false);
  const automaticSearch = !freeMode && (backgroundMode || selectedCities.length > 1);

  const {
    job,
    results: jobResults,
    loading: jobLoading,
    error: jobError,
    isRunning: jobActive,
    blocksNewSearch: jobRunning,
    startJob,
    cancelJob,
    retryJob,
    resetJob,
    jobs, availability, historyError, refreshHistory, openJob,
  } = useSearchJob();

  const freeSearch = useFreeSearchJob();

  const freeBusy =
    freeSearch.isRunning || freeSearch.loading;

  useEffect(() => {
    if (freeSearch.job) {
      setFreeMode(true);
      setSearched(true);
    }
  }, [freeSearch.job?._id]);

  useEffect(() => {
    if (freeMode && freeSearch.job) {
      setLeads(freeSearch.results);
    }
  }, [freeMode, freeSearch.job, freeSearch.results]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (freeBusy || jobRunning || jobLoading || loading || savingLeadId) return;

    clearSearchResults();

    setError("");

    if (
      !filters.country ||
      selectedCities.length === 0 ||
      !filters.niche
    ) {
      setError(
        "Please select country, at least one city and business niche."
      );

      setSearched(true);

      return;
    }

    if (freeMode) {
      setSearched(true);

      if (selectedCities.length !== 1) {
        setError("Free search supports one city per request.");
        return;
      }

      resetJob();

      await freeSearch.startJob({
        country: filters.country,
        city: selectedCities[0].name,
        niche: filters.niche,
        requestedLeads: freeLimit,
      });

      return;
    }

    if (backgroundMode || selectedCities.length > 1) {
      if (availability?.ready !== true) {
        setError(availability?.reason || "Background search is unavailable.");
        return;
      }
      setSearched(false);

      await startJob({
        country: filters.country,
        niche: filters.niche,
        cityIds: filters.cityIds,
        allCities: false, // Send exact selected city IDs, including region-filtered selections.
        requestedLeads,
        filters: advancedFilters,
      });

      return;
    }

    resetJob();

    await fetchLeads(1);
  };

  // Change Page
  const handlePageChange = (page) => {
    if (
      page < 1 ||
      page === currentPage ||
      freeBusy || jobRunning || jobLoading || loading ||
      savingLeadId
    ) {
      return;
    }

    if (
      page > currentPage &&
      !pagination.hasNextPage
    ) {
      return;
    }

    if (
      page > 1 &&
      !pageTokens.current[page]
    ) {
      return;
    }

    fetchLeads(page);
  };

  // Reset Filters
  const handleReset = () => {
    if (freeBusy || jobRunning || jobLoading || loading || savingLeadId) return;

    resetFilters();
    setBackgroundMode(false);
    setFreeMode(true);
    setFreeLimit(10);

    clearSearchResults();

    setSearched(false);
    setError("");
  };

  // Validate Website Link
  const getWebsiteLink = (website) => {
    if (!website) return "";

    try {
      const url = new URL(website);

      if (
        ["http:", "https:"].includes(
          url.protocol
        )
      ) {
        return url.href;
      }
    } catch {
      return "";
    }

    return "";
  };

  // Save Google Places Lead
  // Save verified server-side free search reference
  const handleAddFreeLead = async (business) => {
    if (savingLeadId || loading || freeBusy) return;

    if (!["Wikidata", "Web Search"].includes(business.source)) return;

    const resultId = String(business._id || "");

    if (!/^[a-fA-F0-9]{24}$/.test(resultId)) {
      setError("Invalid search result. Please search again.");
      return;
    }

    const leadKey = `free-${resultId}`;

    try {
      setSavingLeadId(leadKey);

      setSaveMessages(previous => ({
        ...previous,
        [leadKey]: null,
      }));

      await backendApi.post("/leads", {
        source: business.source,
        freeSearchResultId: resultId,
      });

      setSaveMessages(previous => ({
        ...previous,
        [leadKey]: {
          type: "success",
          text: "Lead saved successfully!",
        },
      }));

    } catch (err) {
      const isDuplicate =
        err.response?.status === 409;

      setSaveMessages(previous => ({
        ...previous,
        [leadKey]: {
          type: isDuplicate ? "warning" : "error",
          text: isDuplicate
            ? "This business is already saved in My Leads."
            : err.response?.data?.message ||
              "Unable to save lead. Please try again.",
        },
      }));

    } finally {
      setSavingLeadId("");
    }
  };

  const handleAddLead = async (place) => {
    if (savingLeadId || loading) return;

    const googlePlaceId =
      place.googlePlaceId || place.id;

    if (!googlePlaceId) {
      setError("Google Place ID is missing.");
      return;
    }

    const leadKey = String(googlePlaceId);

    const token = sessionStorage.getItem(
      "leadFinderToken"
    );

    if (!token) {
      setSaveMessages((previous) => ({
        ...previous,

        [leadKey]: {
          type: "error",
          text:
            "Please login again. Authentication token not found.",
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

      // Save Place ID and user-selected filters
      const payload = {
        googlePlaceId: String(googlePlaceId),

        source: "Google Places",

        country: filters.country,

        city: selectedCities[0]?.name || "",

        niche: filters.niche,

        status: "New Lead",
      };

      await backendApi.post(
        "/leads",
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setSaveMessages((previous) => ({
        ...previous,

        [leadKey]: {
          type: "success",
          text: "Lead saved successfully!",
        },
      }));

    } catch (err) {
      console.error(
        "Save Lead Error:",
        err.response?.status || err.message
      );

      const isDuplicate =
        err.response?.status === 409;

      setSaveMessages((previous) => ({
        ...previous,

        [leadKey]: {
          type: isDuplicate
            ? "warning"
            : "error",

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
    <div className="min-w-0">

      <div className="mx-auto max-w-7xl">

        {/* Page Heading */}
        <div className="mb-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">

          <h1 className="text-3xl font-semibold tracking-tight text-[#071B49]">
            Search Leads
          </h1>

          <p className="mt-2 text-gray-600">
            {freeMode ? "Discover businesses, published WhatsApp contacts and website chat widgets." : "Find businesses using Google Places API."}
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

        {/* Search Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">

          <h2 className="mb-6 flex items-center gap-2 text-lg font-semibold text-[#071B49]">
            <SlidersHorizontal size={20} /> Search Filters
          </h2>

          <form onSubmit={handleSubmit}>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">

              {/* Country Dropdown */}
              <CustomDropdown
                label="Select Country"
                value={filters.country}
                placeholder="Select Country"
                options={countries.map(
                  (item) => item.country
                )}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading ||
                  !!savingLeadId ||
                  countriesLoading ||
                  !!countriesError
                }
                onChange={handleCountryChange}
              />

              {/* Multiple Cities Dropdown */}
              <MultiCityDropdown
                cityRecords={cityRecords}
                selectedIds={filters.cityIds}
                onToggle={handleToggleCity}
                onSelectAll={handleSelectAllCities}
                onClear={handleClearCities}
                loading={citiesLoading}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading ||
                  !!savingLeadId ||
                  !filters.country ||
                  !!citiesError ||
                  cityRecords.length === 0
                }
              />

              {/* Business Niche Dropdown */}
              <CustomDropdown
                label="Business Niche"
                value={filters.niche}
                placeholder={
                  !filters.country
                    ? "Select Country First"
                    : "Select Business Niche"
                }
                options={niches}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading ||
                  !!savingLeadId ||
                  countriesLoading ||
                  !!countriesError ||
                  !filters.country ||
                  niches.length === 0
                }
                onChange={handleNicheChange}
              />

            </div>

            {/* Cities Loading */}
            {citiesLoading && (
              <p className="mt-3 text-sm text-blue-600">
                Loading cities, please wait...
              </p>
            )}

            {/* Cities Error */}
            {citiesError && (
              <p className="mt-3 text-sm text-red-600">
                {citiesError}
              </p>
            )}

            <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <label className="flex items-center gap-3 font-semibold text-[#071B49]">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#071B49]" checked={freeMode}
                  disabled={freeBusy || loading || jobRunning || jobLoading || !!savingLeadId}
                  onChange={e => { setFreeMode(e.target.checked); clearSearchResults(); setSearched(false); setError(""); }} />
                Automatic Business Search (No Billing)
              </label>
              {freeMode && <div>
                <label className="block text-sm">Maximum websites to inspect</label>
                <select value={freeLimit} disabled={loading || freeBusy} onChange={e => setFreeLimit(Number(e.target.value))} className="mt-2 min-w-28 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#071B49] focus:outline-none">
                  {[1, 3, 5, 10, 20, 30, 50].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <p className="mt-2 text-sm">Automatically discovers businesses using web search, Wikidata and local records. Website inspection may take several minutes.</p>
              </div>}
            </div>
            {!freeMode && <>
            {/* Background Search Settings */}
            <div className="mt-6 space-y-5">
              <label className="flex items-center gap-3 text-sm font-semibold text-[#071B49]">
                <input
                  type="checkbox"
                  checked={backgroundMode || selectedCities.length > 1}
                  disabled={jobRunning || jobLoading || selectedCities.length > 1}
                  onChange={(e) => { setBackgroundMode(e.target.checked); clearSearchResults(); setSearched(false); setError(""); }}
                  className="accent-[#071B49]"
                />
                Automatic WhatsApp Lead Search
              </label>

              {(backgroundMode || selectedCities.length > 1) && (
                <LeadCountSelector
                  value={requestedLeads}
                  onChange={setRequestedLeads}
                  disabled={jobRunning || jobLoading}
                />
              )}
            </div>

            {(backgroundMode || selectedCities.length > 1) && availability?.maxApiRequestsPerJob && requestedLeads >= availability.maxApiRequestsPerJob && (
              <p className="mt-3 text-xs">This job has a budget of {availability.maxApiRequestsPerJob} API requests (discovery and details combined). The requested target may exceed the maximum possible results.</p>
            )}

            {/* Advanced Qualification Filters */}
            {(backgroundMode || selectedCities.length > 1) && (
              <div className="mt-6 rounded-xl border border-[#071B49] bg-white p-5">

                <h3 className="mb-4 text-lg font-bold text-[#071B49]">
                  Advanced Filters
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                  {[
                    ["websiteRequired", "Website Required", false],
                    ["whatsappConfirmedOnly", "Published WhatsApp Contact Required", true],
                    ["manualWhatsAppOnly", "Manual WhatsApp Only", true],
                    ["withoutChatbotOnly", "Without Chatbot Only", true],
                    ["manualWhatsAppClaimOnly", "Published Human WhatsApp Support Claim", false],
                    ["noKnownChatWidgetOnly", "No Known Chat Widget Detected (Static Pages)", false],
                    ["excludePreviouslyExported", "Exclude Previously Exported Leads", false],
                  ].map(([name, label, unavailable]) => (
                    <label
                      key={name}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={advancedFilters[name]}
                        disabled={jobRunning || jobLoading || unavailable}
                        onChange={(e) =>
                          handleAdvancedFilter(
                            name,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 accent-[#071B49]"
                      />

                      <span>
                        {label}
                        {unavailable && name !== "whatsappConfirmedOnly" && (
                          <small className="block">
                            Verification unavailable
                          </small>
                        )}
                      </span>
                    </label>
                  ))}

                </div>

                <p className="mt-4 text-xs text-black">
                  WhatsApp contact links are detected from
                  public website content. Account activity
                  and manual operation are not verified. The two evidence-based filters match published claims or observed static pages, not proof of manual operation or chatbot absence.
                </p>

              </div>
            )}

            </>}
            {automaticSearch && availability?.ready !== true && (
              <p role="status" className="mt-4 rounded-lg border border-[#071B49] p-3 text-sm">
                {availability?.reason || "Checking automatic search availability…"}
                {" "}Uncheck Automatic WhatsApp Lead Search for a basic single-city map search.
              </p>
            )}
            {automaticSearch && error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

            {/* Search Buttons */}
            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">

              <button
                type="submit"
                disabled={
                  freeBusy || jobRunning || jobLoading || loading ||
                  (automaticSearch && availability?.ready !== true) ||
                  !!savingLeadId ||
                  countriesLoading ||
                  !!countriesError ||
                  citiesLoading ||
                  !!citiesError
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#071B49] px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                <SearchIcon size={18} />
                {loading
                  ? "Searching..."
                  : "Search Leads"}
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading || !!savingLeadId
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#071B49] hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw size={16} /> Reset Filters
              </button>

            </div>

          </form>

        </div>

        {!freeMode && !automaticSearch && <div ref={inspectionPanelRef}>
          <ManualWebsiteInspection
            key={inspectionTarget?.id || "standalone"}
            selectedBusiness={inspectionTarget}
            onClearSelection={() => setInspectionTarget(null)}
            onInspected={report => {
              if (!inspectionTarget) return;
              const evidence = summarizeCardEvidence(report);
              if (!evidence) return;
              setContactEvidence(previous => ({
                ...previous, [inspectionTarget.id]: evidence,
              }));
            }}
          />
        </div>}

        {!freeMode && jobs.length > 0 && (
          <div className="mt-6 rounded-xl border border-[#071B49] bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-[#071B49]">Search History</h2>
              <button type="button" onClick={() => refreshHistory()} className="text-sm underline">Refresh</button>
            </div>
            <label className="mt-3 block text-sm" htmlFor="prior-search">Open a previous search</label>
            <select id="prior-search" value={job?._id || ""} disabled={jobLoading} onChange={(e) => { if (e.target.value) { setSearched(false); openJob(e.target.value); } }} className="mt-2 w-full rounded-lg border border-[#071B49] p-3">
              <option value="">Select search</option>
              {jobs.map(item => <option key={item._id} value={item._id}>{item.country} · {item.niche} · {item.status} · {item.totalLeads || 0}/{item.requestedLeads} · {new Date(item.createdAt).toLocaleString()}</option>)}
            </select>
            {availability?.ready === false && <p className="mt-2 text-sm">{availability.reason}</p>}
          </div>
        )}
        {!freeMode && historyError && <p className="mt-4 text-sm" role="alert">{historyError}</p>}
        {!freeMode && <SearchJobProgress
          key={job?._id || "no-job"}
          availability={availability}
          job={job}
          results={jobResults}
          error={jobError}
          isRunning={jobActive}
          onCancel={cancelJob}
          onRetry={retryJob}
          loading={jobLoading}
        />}

        {/* Google Places Results */}
                {freeMode && freeSearch.job && (
          <section className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

            <h2 className="text-xl font-bold text-[#071B49]">
              Automatic Search Progress
            </h2>

            <p className="inline-flex rounded-full bg-[#071B49]/5 px-3 py-1 text-sm font-semibold capitalize text-[#071B49]">
              Status: {freeSearch.job.status}
            </p>

            <div
              role="progressbar"
              aria-valuenow={freeSearch.job.progress || 0}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-slate-200"
            >
              <div
                className="h-full bg-[#071B49] transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(0, freeSearch.job.progress || 0))}%`,
                }}
              />
            </div>

            <p className="text-center font-bold text-[#071B49]">
              {freeSearch.job.progress || 0}% Completed
            </p>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                ["Accepted Businesses", freeSearch.job.totalBusinesses],
                ["Websites Inspected", freeSearch.job.inspectedBusinesses],
                ["Businesses with Published WhatsApp", freeSearch.job.whatsappLeads],
                ["Chatbots Detected", freeSearch.job.chatbotLeads],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <p className="text-sm">{label}</p>
                  <p className="mt-2 text-2xl font-bold text-[#071B49]">
                    {value || 0}
                  </p>
                </div>
              ))}
            </div>

            {freeSearch.job.currentBusiness && (
              <p>
                Inspecting: {freeSearch.job.currentBusiness}
              </p>
            )}

            {freeSearch.job.errorMessage && (
              <p role="alert">
                {freeSearch.job.errorMessage}
              </p>
            )}

            {freeSearch.isRunning && (
              <button
                type="button"
                onClick={freeSearch.cancelJob}
                disabled={
                  freeSearch.loading ||
                  freeSearch.job.status === "cancelling"
                }
                className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                {freeSearch.job.status === "cancelling"
                  ? "Cancelling..."
                  : "Cancel Search"}
              </button>
            )}

          </section>
        )}

        {freeMode && freeSearch.error && (
          <div role="alert" className="mt-5 rounded-lg border border-[#071B49] bg-white p-4">
            <p>{freeSearch.error}</p>

            {freeSearch.job && (
              <button
                type="button"
                onClick={freeSearch.refreshJob}
                className="mt-2 font-semibold text-[#071B49] underline"
              >
                Refresh Progress
              </button>
            )}
          </div>
        )}

{freeMode && searched && (
  <section className="mt-8 space-y-5">

    <h2 className="text-2xl font-bold text-[#071B49]">
      Automatic Business Search Results
    </h2>

    {freeBusy && (
      <div
        role="status"
        className="rounded-xl border border-[#071B49] bg-white p-6"
      >
        Discovering businesses and inspecting websites.
        Please wait...
      </div>
    )}

    {error && (
      <div
        role="alert"
        className="rounded-lg border border-[#071B49] bg-white p-4"
      >
        {error}
      </div>
    )}

    {!loading && !error && (
      <>


        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

          <StatCard
            title="Total Businesses"
            value={leads.length}
          />

          <StatCard
            title="Businesses with Published WhatsApp"
            value={leads.filter(lead => lead.whatsappFound === true).length}
          />

          <StatCard
            title="Chatbots Detected"
            value={leads.filter(lead => lead.chatbotFound === true).length}
          />

        </div>

        {/* Empty Results */}
        {!freeBusy && !freeSearch.error && leads.length === 0 && (
          <div className="rounded-xl border border-[#071B49] bg-white p-8 text-center">

            <h3 className="text-lg font-bold text-[#071B49]">
              No Businesses Found
            </h3>

            <p className="mt-2 text-sm">
              No business websites passed validation or were
              discovered for your selected filters.
            </p>

          </div>
        )}

        {/* Business Cards */}
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">

          {leads.map((place, index) => {

            const leadKey = String(
              place._id ||
              place.id ||
              place.wikidataId ||
              `free-business-${index}`
            );

            const business = {
              ...place,

              country:
                place.country ||
                filters.country,

              city:
                place.city ||
                selectedCities[0]?.name ||
                "",

              niche:
                place.niche ||
                filters.niche,
            };

            return (
              <article
                key={leadKey}
                className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >

                <div>
                  <p className="font-semibold text-[#071B49]">
                    {business.niche}
                  </p>

                  <p className="mt-1 text-xs">
                    Discovery Source:{" "}
                    {business.source || "Unknown"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-700">
                  <p className="font-semibold text-[#071B49]">
                    {business.locationEvidenceStatus === "city_evidence_found"
                      ? "City matched in published address"
                      : business.locationEvidenceStatus === "city_title_match"
                        ? "City mentioned in website title"
                        : "City unconfirmed"}
                  </p>
                  {business.locationEvidenceText && <p className="mt-1 break-words">{business.locationEvidenceText}</p>}
                  {business.locationEvidenceStatus !== "city_evidence_found" && <p className="mt-1">Physical address not confirmed. Map search is approximate.</p>}
                  <p className="mt-1">Published contacts are not independently verified.</p>
                </div>
                <BusinessContactMap
                  place={business}

                  websiteLink={getWebsiteLink(
                    business.website
                  )}

                  showMap={
                    openMapKey === null
                      ? index === 0
                      : openMapKey === leadKey
                  }

                  onToggleMap={() =>
                    setOpenMapKey(previous =>
                      (
                        previous === null
                          ? index === 0
                          : previous === leadKey
                      )
                        ? ""
                        : leadKey
                    )
                  }
                />

                {/* Secure Free Search Add Lead */}
                <div className="mt-4 border-t border-slate-200 pt-4">

                  {business.source === "Manual" ? (
                    <p className="font-semibold text-[#071B49]">
                      Already in My Leads
                    </p>
                  ) : ["Wikidata", "Web Search"].includes(business.source) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAddFreeLead(business)}
                        disabled={
                          !!savingLeadId ||
                          freeBusy ||
                          loading ||
                          !business._id ||
                          ["success", "warning"].includes(
                            saveMessages[`free-${business._id}`]?.type
                          )
                        }
                        className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingLeadId === `free-${business._id}`
                          ? "Saving..."
                          : saveMessages[`free-${business._id}`]?.type === "success"
                          ? "Lead Saved"
                          : saveMessages[`free-${business._id}`]?.type === "warning"
                          ? "Already Saved"
                          : "Add Lead"}
                      </button>

                      {saveMessages[`free-${business._id}`] && (
                        <p
                          role="status"
                          className="mt-3 text-sm font-semibold text-[#071B49]"
                        >
                          {saveMessages[`free-${business._id}`].text}
                        </p>
                      )}
                    </>
                  )}

                </div>


              </article>
            );
          })}

        </div>
      </>
    )}

  </section>
)}
{!freeMode && searched && !automaticSearch && (
          <div className="mt-8">

            {/* Results Heading */}
            <div className="mb-5">

              <h2 className="text-xl font-bold text-[#071B49]">
                Google Places Results
              </h2>

              {/* Google Maps Attribution */}
              <p
                className="mt-2 text-sm font-medium text-gray-700"
                translate="no"
              >
                Google Maps
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {loading
                  ? "Searching businesses..."
                  : error
                  ? "Search unsuccessful"
                  : `${leads.length} businesses on this page`}
              </p>

            </div>

            {/* Error Message */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600">
                {error}
              </div>
            )}

            {/* Loading Message */}
            {loading && (
              <div className="rounded-lg border border-blue-100 bg-white p-6 text-center text-[#071B49]">
                Loading Google Places businesses...
              </div>
            )}

            {/* Business Results */}
            {!loading && !error && (
              <>

                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">

                  {leads.map((place, index) => {
                    const websiteLink =
                      getWebsiteLink(place.website);

                    const leadKey = String(
                      place.googlePlaceId ||
                        place.id ||
                        `business-${index}`
                    );

                    const saveMessage =
                      saveMessages[leadKey];

                    return (
                      <div
                        key={leadKey}
                        className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                      >

                        {/* Business Name */}
                        <h3 className="text-lg font-bold text-[#071B49]">
                          {place.name ||
                            "Business Name Unavailable"}
                        </h3>

                        {/* Business Status */}
                        {place.businessStatus && (
                          <div className="mt-2">

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                place.businessStatus ===
                                "OPERATIONAL"
                                  ? "bg-green-100 text-green-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {place.businessStatus.replace(
                                /_/g,
                                " "
                              )}
                            </span>

                          </div>
                        )}

                        {/* Business Information */}
                        <div className="mt-4 space-y-3 text-sm text-gray-600">

                          <p>
                            <strong className="text-[#071B49]">
                              Address:
                            </strong>{" "}

                            {place.address ||
                              "Address not listed"}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              Country Filter:
                            </strong>{" "}

                            {filters.country}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              City Filter:
                            </strong>{" "}

                            {selectedCities[0]?.name || ""}
                          </p>

                          <p>
                            <strong className="text-[#071B49]">
                              Business Niche:
                            </strong>{" "}

                            {filters.niche}
                          </p>

                          {/* Google Rating */}
                          {place.rating != null && (
                            <p>
                              <strong className="text-[#071B49]">
                                Rating:
                              </strong>{" "}

                              <span className="font-semibold text-amber-600">
                                ★ {place.rating} / 5
                              </span>
                            </p>
                          )}

                          {/* Total Reviews */}
                          {place.userRatingCount != null && (
                            <p>
                              <strong className="text-[#071B49]">
                                Reviews:
                              </strong>{" "}

                              {place.userRatingCount}
                            </p>
                          )}

                          {/* Coordinates */}
                          {place.latitude != null &&
                            place.longitude != null && (
                              <p>
                                <strong className="text-[#071B49]">
                                  Location:
                                </strong>{" "}

                                {place.latitude},{" "}
                                {place.longitude}
                              </p>
                            )}

                          <BusinessContactMap
                            place={place}
                            showName={false}
                            websiteLink={websiteLink}
                            evidence={Object.hasOwn(contactEvidence, leadKey) ? contactEvidence[leadKey] : null}
                            onInspect={place.googlePlaceId || place.id ? () => {
                              setInspectionTarget({ id: leadKey, name: place.name || "Selected business" });
                              inspectionPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                            } : undefined}
                            showMap={openMapKey === null ? index === 0 : openMapKey === leadKey}
                            onToggleMap={() => setOpenMapKey(previous =>
                              (previous === null ? index === 0 : previous === leadKey) ? "" : leadKey
                            )}
                          />

                          {/* Add Lead Button */}
                          <div className="border-t border-blue-100 pt-4">

                            <button
                              type="button"
                              onClick={() =>
                                handleAddLead(place)
                              }
                              disabled={
                                !!savingLeadId ||
                                freeBusy || jobRunning || jobLoading || loading ||
                                saveMessage?.type ===
                                  "success"
                              }
                              className="rounded-lg bg-[#071B49] px-5 py-2.5 font-semibold text-white transition hover:bg-[#123B7A] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {savingLeadId === leadKey
                                ? "Saving..."
                                : saveMessage?.type ===
                                  "success"
                                ? "Lead Saved"
                                : "Add Lead"}
                            </button>

                            {saveMessage && (
                              <p
                                className={`mt-2 text-sm font-medium ${
                                  saveMessage.type ===
                                  "success"
                                    ? "text-green-600"
                                    : saveMessage.type ===
                                      "warning"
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

                {/* Google Places Pagination */}
                {(pagination.hasNextPage ||
                  currentPage > 1) && (
                  <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-xl border border-blue-100 bg-white p-5 sm:flex-row">

                    <p className="text-sm font-medium text-[#071B49]">

                      Page {currentPage}

                      <span className="ml-2 text-gray-500">
                        ({leads.length} businesses)
                      </span>

                    </p>

                    <div className="flex flex-wrap items-center gap-2">

                      {/* Previous Page */}
                      <button
                        type="button"
                        onClick={() =>
                          handlePageChange(
                            currentPage - 1
                          )
                        }
                        disabled={
                          freeBusy || jobRunning || jobLoading || loading ||
                          !!savingLeadId ||
                          !pagination.hasPrevPage
                        }
                        className="rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold text-[#071B49] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Previous
                      </button>

                      {/* Current Page */}
                      <span className="rounded-lg bg-[#071B49] px-4 py-2 text-sm font-bold text-white">
                        {currentPage}
                      </span>

                      {/* Next Page */}
                      <button
                        type="button"
                        onClick={() =>
                          handlePageChange(
                            currentPage + 1
                          )
                        }
                        disabled={
                          freeBusy || jobRunning || jobLoading || loading ||
                          !!savingLeadId ||
                          !pagination.hasNextPage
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

            {/* No Businesses Found */}
            {!loading &&
              !error &&
              leads.length === 0 && (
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