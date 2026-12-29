import LocationSearchBanner from "../Components/LocationSearchBanner";
import BusinessResultsTable, { BusinessResultRow, getBusinessFields, getWhatsAppOperation, safeWebsite } from "../Components/DashboardResults";
import { Search as SearchIcon, ChevronDown, Minus, Plus, SlidersHorizontal } from "lucide-react";
import LeadCountSelector from "../Components/LeadCountSelector";
import SearchJobProgress from "../Components/SearchJobProgress";
import ManualWebsiteInspection from "../Components/ManualWebsiteInspection";
import BusinessContactMap from "../Components/BusinessContactMap";
import { summarizeCardEvidence } from "../utils/businessPresentation";
import useSearchJob from "../hooks/useSearchJob";
import useFreeSearchJob from "../hooks/useFreeSearchJob";

import MultiCityDropdown from "../Components/MultiCityDropdown";

import { useState, useRef, useEffect, useMemo } from "react";
import useSearch from "../hooks/useSearch";
import useMarkets from "../hooks/useMarkets";
import useCities from "../hooks/useCities";
import { getWorldwideMarkets, useWorldwideCities, WORLDWIDE_NICHES } from "../hooks/useWorldwideDiscovery";
import backendApi from "../api/backendApi";

const DEFAULT_LIMIT = 20;
const FREE_LIMITS = [1,3,5,10,20,30,50];

const DEFAULT_RESULT_FILTERS = {
  whatsapp: false, websiteRequired: false, withoutWebsite: false,
  withoutChatbot: false, whatsappOperation: "", hideExported: false,
  address: false, email: "",
};

const RESULT_FILTER_OPTIONS = [
  ["whatsapp", "Published WhatsApp only", "Prioritize WhatsApp-publishing websites and require a number with published evidence."],
  ["websiteRequired", "Website required", "Show businesses with a website."],
  ["withoutWebsite", "Only businesses without a website", "Show records with no website found. Free website discovery may return none."],
  ["withoutChatbot", "No detected chatbot", "Require a completed inspection with no known widget detected in static pages."],
  ["whatsappOperation", "WhatsApp operation type", "Filter by published manual, automated, mixed or unknown support claims."],
  ["hideExported", "Hide previously exported leads", "Exclude matching saved businesses from CSV and XLSX export history."],
  ["address", "Address available", "Require a published business address."],
  ["email", "Email availability", "Show all, with a published email, or with no email found."],
];

const normalizedText = value => String(value || "").trim().toLowerCase().replace(/\s+/g," ");
const websiteKey = value => {
  try {
    const u = new URL(safeWebsite(value));
    return u.hostname.toLowerCase().replace(/^www\./,"") + u.pathname.replace(/\/+$/,"");
  } catch { return ""; }
};
const locationKey = place => [normalizedText(place.country), normalizedText(place.city)].join("|");
const businessKeys = place => {
  const keys = [];
  const location = locationKey(place);
  const name = normalizedText(place.name);
  const googleId = place.googlePlaceId;
  const wikiId = place.wikidataId;
  if (googleId) keys.push("google:"+String(googleId));
  if (wikiId) keys.push("wiki:"+String(wikiId));
  if (place.freeSearchResultId) keys.push("record:"+String(place.freeSearchResultId));
  if (place._id) keys.push("record:"+String(place._id));
  if (name && place.city && place.country) {
    keys.push("name:"+name+"|"+location);
    const site = websiteKey(place.website);
    const source = websiteKey(place.sourceUrl);
    if (site) keys.push("site:"+site+"|"+name+"|"+location);
    if (source) keys.push("source:"+source+"|"+location);
  }
  return keys;
};
function publishedWhatsApp(place, fields) {
  if (!fields.whatsappNumbers.length) return false;
  const contacts = Array.isArray(place.whatsappContacts) ? place.whatsappContacts : [];
  return Boolean(safeWebsite(place.whatsappEvidenceUrl)
    || contacts.some(c => c?.number && safeWebsite(c?.pageUrl))
    || (place.whatsappFound === true && /^https?:\/\/(?:wa\.me|(?:api|web)\.whatsapp\.com)\//i.test(place.whatsappLink || "")));
}
function matchesResultFilters(place, fields, filters, exportedKeys) {
  const hasSite = Boolean(safeWebsite(place.website));
  const widgetStatus = place.chatWidgetStatus || place.evidence?.chatWidgetStatus;
  return (!filters.whatsapp || publishedWhatsApp(place,fields))
    && (!filters.websiteRequired || hasSite)
    && (!filters.withoutWebsite || !hasSite)
    && (!filters.withoutChatbot || (hasSite && place.inspectionStatus === "Completed" && place.chatbotFound !== true && widgetStatus === "not_detected_static"))
    && (!filters.whatsappOperation || (publishedWhatsApp(place,fields) && getWhatsAppOperation(place,{},fields).type === filters.whatsappOperation))
    && (!filters.hideExported || !businessKeys(place).some(key => exportedKeys.has(key)))
    && (!filters.address || fields.addresses.length > 0)
    && (!filters.email || (filters.email === "yes" ? fields.emails.length > 0 : fields.emails.length === 0));
}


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
  allowCustom = false,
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

  const customValue = allowCustom ? searchTerm.trim() : "";
  const customOption = customValue && !options.some(option => option.toLowerCase() === customValue.toLowerCase());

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
              maxLength={allowCustom ? 150 : undefined}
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

                  if (allowCustom && customValue) {
                    handleSelect(options.find(option => option.toLowerCase() === customValue.toLowerCase()) || customValue);
                  } else if (filteredOptions.length > 0) {
                    handleSelect(filteredOptions[0]);
                  }
                }
              }}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-3 text-sm text-[#071B49] outline-none focus:border-[#071B49]"
            />
          </div>

          {customOption && (
            <button type="button" className="block w-full border-b border-blue-100 px-4 py-3 text-left text-sm font-semibold text-[#071B49] break-words" onClick={() => handleSelect(customValue)}>Use “{customValue}”</button>
          )}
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
                  {allowCustom ? "Type any industry and select Use." : "No results found"}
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
function Search({ onLeadSaved } = {}) {
  const [freeMode, setFreeMode] = useState(true);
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

  const markets = useMarkets();
  const worldwideMarkets = useMemo(() => getWorldwideMarkets(markets.countries), [markets.countries]);
  const countries = freeMode ? worldwideMarkets : markets.countries;
  const countriesLoading = !freeMode && markets.loading;
  const countriesError = freeMode ? "" : markets.error;
  const retryCountries = markets.retryCountries;
  const selectedWorldwideMarket = worldwideMarkets.find(m => m.country === filters.country);
  const paidCities = useCities(freeMode ? "" : filters.country);
  const globalCities = useWorldwideCities(
    freeMode ? filters.country : "",
    freeMode ? selectedWorldwideMarket?.countryCode : "",
    Boolean(freeMode && selectedWorldwideMarket?.configured)
  );
  const cityRecords = freeMode ? globalCities.records : paidCities.cityRecords;
  const citiesLoading = !freeMode && paidCities.loading;
  const citiesError = freeMode ? "" : paidCities.error;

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

  const marketNiches = (selectedMarket?.niches || []).map(item => item.niche);
  const niches = freeMode
    ? [...new Set([...WORLDWIDE_NICHES, ...marketNiches])].sort((a,b) => a.localeCompare(b))
    : marketNiches;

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
    if (freeMode) {
      handleFilterChange("city", records[0]?.name || "");
    } else {
      selectAllCities(records);
    }
    resetCityResults();
  };

  // Clear Selected Cities
  const handleClearCities = () => {
    clearCities();
    resetCityResults();
  };

  // Selected City Records
  const selectedCities = freeMode
    ? (filters.city.trim() ? [{ name: filters.city.trim() }] : [])
    : cityRecords.filter(city => filters.cityIds.includes(city.geonameId));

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

  const [resultFilters, setResultFilters] = useState({...DEFAULT_RESULT_FILTERS});
  const [resultQuery, setResultQuery] = useState("");
  const [exportLookup, setExportLookup] = useState({status:"idle",keys:new Set()});
  const [exportRetry, setExportRetry] = useState(0);
  const activeFilterCount = Object.values(resultFilters).filter(Boolean).length;
  const setResultFilter = (key,checked) => {
    setResultFilters(previous => ({
      ...previous, [key]: checked,
      ...(checked && key === "websiteRequired" ? {withoutWebsite:false} : {}),
      ...(checked && key === "withoutWebsite" ? {websiteRequired:false,withoutChatbot:false} : {}),
      ...(checked && key === "withoutChatbot" ? {withoutWebsite:false,websiteRequired:true} : {}),
    }));
    if (key === "hideExported" && checked) setExportLookup({status:"loading",keys:new Set()});
  };
  const filteredLeads = leads.filter(place => {
    if (resultFilters.hideExported && exportLookup.status !== "ready") return false;
    const f = getBusinessFields(place);
    return matchesResultFilters(place,f,resultFilters,exportLookup.keys)
      && (!resultQuery.trim() || [place.name, place.city, place.country, place.niche, ...f.addresses, ...f.emails, ...f.phones, ...f.whatsappNumbers].join(" ").toLowerCase().includes(resultQuery.trim().toLowerCase()));
  });
  const [freeLimit, setFreeLimit] = useState(10);
  const [locationMode,setLocationMode] = useState("smart");
  const smartSupported = Boolean(selectedWorldwideMarket?.countryCode);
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

  useEffect(() => {
    if (!freeMode || !resultFilters.hideExported) return;
    const controller = new AbortController();
    setExportLookup({status:"loading",keys:new Set()});
    const loadExportHistory = async () => {
      try {
        const [saved, history] = await Promise.all([
          backendApi.get("/leads",{signal:controller.signal}),
          backendApi.get("/export-history/exported-leads",{signal:controller.signal}),
        ]);
        if (controller.signal.aborted) return;
        if (saved.data?.success === false || history.data?.success === false ||
            !Array.isArray(saved.data?.leads) ||
            !Array.isArray(history.data?.csvExportedLeadIds) ||
            !Array.isArray(history.data?.xlsxExportedLeadIds)) throw new Error("Export history was unavailable.");
        const ids = new Set([...history.data.csvExportedLeadIds,...history.data.xlsxExportedLeadIds].map(String));
        const keys = new Set(saved.data.leads.filter(lead=>ids.has(String(lead._id))).flatMap(businessKeys));
        setExportLookup({status:"ready",keys});
      } catch (err) {
        if (!controller.signal.aborted) setExportLookup({status:"error",keys:new Set()});
      }
    };
    loadExportHistory();
    return () => controller.abort();
  },[freeMode,resultFilters.hideExported,freeSearch.job?._id,exportRetry]);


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
        locationMode: smartSupported ? locationMode : "exact",
        preferWhatsApp: Boolean(resultFilters.whatsapp || resultFilters.whatsappOperation),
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
    setLocationMode("smart");
    setResultFilters({...DEFAULT_RESULT_FILTERS});
    setResultQuery("");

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
      onLeadSaved?.();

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
      onLeadSaved?.();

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

      <div className="lf-search-workspace">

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
        <div className="lf-panel lf-discovery">

          <form onSubmit={handleSubmit}>
            <LocationSearchBanner country={filters.country} city={selectedCities.length === 1 ? selectedCities[0].name : ""}>
          <div className="lf-section-head">
            <h2>Find businesses</h2>
            <details className="lf-mode">
              <summary><SlidersHorizontal size={15}/> Search mode <ChevronDown size={14}/></summary>
              <label><input type="checkbox" checked={freeMode} disabled={freeBusy || loading || jobRunning || jobLoading || !!savingLeadId} onChange={e => { setFreeMode(e.target.checked); resetFilters(); clearSearchResults(); setSearched(false); setError(""); }} /> Free website search (no Google billing)</label>
            </details>
          </div>




            <div className="lf-search-grid">

              {/* Country Dropdown */}
              <CustomDropdown
                label="Country"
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
                key={`${freeMode ? "free" : "paid"}:${filters.country}`}
                selectedIds={freeMode ? cityRecords.filter(city => city.name === filters.city).map(city => city.geonameId) : filters.cityIds}
                allowCustom={freeMode}
                customCity={freeMode ? filters.city : ""}
                dataSource={freeMode ? globalCities.source : "GeoNames"}
                suggestionsLoading={freeMode && globalCities.loading}
                onToggle={handleToggleCity}
                onSelectAll={handleSelectAllCities}
                onClear={handleClearCities}
                loading={citiesLoading}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading ||
                  !!savingLeadId ||
                  !filters.country ||
                  !!citiesError ||
                  (!freeMode && cityRecords.length === 0)
                }
              />

              {/* Business Niche Dropdown */}
              <CustomDropdown
                label="Industry"
                value={filters.niche}
                placeholder={
                  !filters.country
                    ? "Select Country First"
                    : freeMode ? "Select or type industry" : "Select Business Niche"
                }
                options={niches}
                allowCustom={freeMode}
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

            {freeMode && <div className="lf-search-options">
              <div className="lf-limit">
                <label>Websites to inspect</label>
                <div className="lf-stepper">
                  <button type="button" aria-label="Decrease websites" disabled={freeBusy || freeLimit <= 1} onClick={() => setFreeLimit(n => FREE_LIMITS[Math.max(0,FREE_LIMITS.indexOf(n)-1)])}><Minus size={16}/></button>
                  <input aria-label="Maximum websites to inspect" type="text" value={freeLimit} readOnly/>
                  <button type="button" aria-label="Increase websites" disabled={freeBusy || freeLimit >= 50} onClick={() => setFreeLimit(n => FREE_LIMITS[Math.min(FREE_LIMITS.length-1,FREE_LIMITS.indexOf(n)+1)])}><Plus size={16}/></button>
                </div>
              </div>
              {smartSupported && <div className="lf-limit">
                <label htmlFor="lf-location-mode">Search coverage</label>
                <select
                  id="lf-location-mode"
                  className="lf-email-filter"
                  value={locationMode}
                  onChange={e=>setLocationMode(e.target.value)}
                  disabled={freeBusy || !!savingLeadId}
                >
                  <option value="exact">Selected city only</option>
                  <option value="nearby">Include nearby cities</option>
                  <option value="smart">Smart automatic search</option>
                </select>
              </div>}
            </div>}
            </LocationSearchBanner>

            {freeMode && <section className="lf-filter-panel" aria-label="Lead qualification filters">
              <div className="lf-filter-header">
                <div><h3><SlidersHorizontal size={16}/> Filters</h3><p className="lf-muted">Applied to discovered results · all selected conditions must match.</p></div>
                <button type="button" className="lf-btn lf-quiet" disabled={!activeFilterCount} onClick={()=>setResultFilters({...DEFAULT_RESULT_FILTERS})}>Clear filters{activeFilterCount ? ` (${activeFilterCount})` : ""}</button>
              </div>
              <div className="lf-filter-grid">
                {RESULT_FILTER_OPTIONS.map(([key,label,description])=><label key={key} className="lf-filter-option">
                  <span className="lf-filter-copy"><strong>{label}</strong><small>{description}</small></span>
                  {key === "email" ? <select className="lf-email-filter" aria-label={label} value={resultFilters.email} onChange={e=>setResultFilter(key,e.target.value)}><option value="">All</option><option value="yes">Yes</option><option value="no">No</option></select> : key === "whatsappOperation" ?
                  <select
                    className="lf-email-filter"
                    aria-label={label}
                    value={resultFilters.whatsappOperation}
                    onChange={e=>setResultFilter(key,e.target.value)}
                  >
                    <option value="">All</option>
                    <option value="manual">Manual</option>
                    <option value="automated">Automated</option>
                    <option value="conflicting">Mixed</option>
                    <option value="unknown">Unknown</option>
                  </select> : <>
                    <input type="checkbox" role="switch" aria-label={label} checked={resultFilters[key]} onChange={e=>setResultFilter(key,e.target.checked)}/>
                    <span className="lf-switch-track" aria-hidden="true"/>
                  </>}
                </label>)}
              </div>
              {resultFilters.hideExported && exportLookup.status === "loading" && <p className="lf-muted" role="status">Checking export history…</p>}
              {resultFilters.hideExported && exportLookup.status === "error" && <p className="lf-error" role="alert">Export history could not be checked. <button className="lf-btn lf-outline" type="button" onClick={()=>setExportRetry(v=>v+1)}>Retry</button> or turn off this filter.</p>}
            </section>}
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
            <div className="lf-search-actions">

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
                className="lf-btn lf-primary"
              >
                <SearchIcon size={18} />
                {loading || freeBusy || jobRunning ? "Searching..." : "Search leads"}
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={
                  freeBusy || jobRunning || jobLoading || loading || !!savingLeadId
                }
                className="lf-btn lf-quiet"
              >
                Reset
              </button>

            </div>

          </form>
          {freeMode && freeSearch.job && (
            <div className="lf-progress-wrap">
              <div className="lf-progress-caption">
                <span><strong className="capitalize">{freeSearch.job.status}</strong> · {freeSearch.job.inspectedBusinesses || 0} inspected · {freeSearch.job.totalBusinesses || 0} accepted · {freeSearch.job.whatsappLeads || 0} published WhatsApp</span>
                <div className="lf-progress" role="progressbar" aria-label="Search progress" aria-valuenow={freeSearch.job.progress || 0} aria-valuemin={0} aria-valuemax={100}><i style={{width: `${Math.min(100, Math.max(0, freeSearch.job.progress || 0))}%`}}/></div>
                <strong>{freeSearch.job.progress || 0}%</strong>
                {freeSearch.isRunning && <button type="button" className="lf-btn lf-quiet" onClick={freeSearch.cancelJob} disabled={freeSearch.loading || freeSearch.job.status === "cancelling"}>{freeSearch.job.status === "cancelling" ? "Cancelling..." : "Cancel"}</button>}
              </div>
              {freeSearch.job.searchedCities?.length > 0 && <p className="lf-muted">Cities searched: {freeSearch.job.searchedCities.join(", ")}</p>}
              {freeSearch.job.coverageNote && <p className="lf-muted">{freeSearch.job.coverageNote}</p>}
              {freeSearch.job.currentBusiness && <p className="lf-muted">Inspecting: {freeSearch.job.currentBusiness}</p>}
              {freeSearch.job.errorMessage && <p role="alert" className="lf-error">{freeSearch.job.errorMessage}</p>}
            </div>
          )}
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

{freeMode && (
  <section className="lf-panel lf-results">
    <div className="lf-section-head">
      <div><h2>Discovered businesses</h2><p className="lf-muted">{searched ? resultFilters.hideExported && exportLookup.status !== "ready" ? "Export history check required" : `${filteredLeads.length} of ${leads.length} businesses` : "Your search results will appear here."}</p></div>
      <label className="lf-query"><SearchIcon size={17}/><input aria-label="Filter businesses" placeholder="Filter businesses..." value={resultQuery} onChange={e => setResultQuery(e.target.value)} /></label>
    </div>
    {freeBusy && <p role="status" className="lf-muted">Discovering businesses and inspecting websites…</p>}
    {error && <p role="alert" className="lf-error">{error}</p>}
    {!error && !loading && (
      <>
        {!freeBusy && (!resultFilters.hideExported || exportLookup.status === "ready") && filteredLeads.length === 0 && <div className="lf-empty">
          <SearchIcon size={28}/><strong>{!searched ? "Start your first search" : leads.length ? "No matching businesses" : freeSearch.error ? "Search unavailable" : "No businesses found"}</strong>
          <span>{!searched ? "Choose a country, city and industry above." : leads.length ? "No business meets every selected condition. Try clearing a filter." : "No matching published business websites were found in the available sources. Try a larger inspection limit or another industry."}</span>
          {searched && leads.length > 0 && activeFilterCount > 0 && <><span>{leads.filter(place=>publishedWhatsApp(place,getBusinessFields(place))).length} published WhatsApp contacts · {leads.filter(place=>getBusinessFields(place).emails.length>0).length} businesses with email</span><button className="lf-btn lf-outline" type="button" onClick={()=>setResultFilters({...DEFAULT_RESULT_FILTERS})}>Show all {leads.length} discovered businesses</button></>}
        </div>}
        {filteredLeads.length > 0 && (
        <BusinessResultsTable>
{filteredLeads.map((place, index) => {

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

            return (<BusinessResultRow key={leadKey} place={business} details={<BusinessContactMap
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
                />}>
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
                        className="lf-btn lf-outline lf-save"
                      >
                        {savingLeadId === `free-${business._id}`
                          ? "Saving..."
                          : saveMessages[`free-${business._id}`]?.type === "success"
                          ? "Lead Saved"
                          : saveMessages[`free-${business._id}`]?.type === "warning"
                          ? "Already Saved"
                          : "Save lead"}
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
</BusinessResultRow>);
})}
</BusinessResultsTable>
        )}
        {filteredLeads.length > 0 && <p className="lf-muted mt-3">WhatsApp “No” means no published contact was found during a completed inspection. Unknown means evidence is insufficient. Email “No” means no public email was found. Contacts and map locations are not independently verified.</p>}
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

                <BusinessResultsTable>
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

                    return (<BusinessResultRow key={leadKey} place={{...place, source: place.source || "Google Places", country: place.country || filters.country, city: place.city || selectedCities[0]?.name || "", niche: place.niche || filters.niche}} evidence={contactEvidence[leadKey]} details={<BusinessContactMap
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
                          />}>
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
</BusinessResultRow>);
})}
</BusinessResultsTable>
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
