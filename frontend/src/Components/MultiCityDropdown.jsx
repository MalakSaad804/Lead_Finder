import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useId,
} from "react";

import {
  ChevronDown,
  Search,
  Check,
  MapPin,
  Loader2,
  X,
} from "lucide-react";

function MultiCityDropdown({
  cityRecords = [],
  selectedIds = [],
  onToggle,
  onSelectAll,
  onClear,
  disabled = false,
  loading = false,
  allowCustom = false,
  customCity = "",
  dataSource = "GeoNames",
  suggestionsLoading = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(200);
  useEffect(() => setVisibleLimit(200), [query, cityRecords, isOpen]);

  const dropdownRef = useRef(null);
  const searchRef = useRef(null);
  const triggerRef = useRef(null);

  const dropdownId = useId();

  // Selected city
  const selectedCity = useMemo(() => {
    return cityRecords.find((city) =>
      selectedIds.includes(city.geonameId)
    ) || (allowCustom && customCity ? { name: customCity } : undefined);
  }, [cityRecords, selectedIds, allowCustom, customCity]);

  // Search cities
  const filteredCities = useMemo(() => {
    if (!allowCustom) {
      const search = query.trim().toLowerCase();

      return cityRecords
        .filter(city => String(city.name || "").toLowerCase().includes(search))
        .sort((a,b) => String(a.name).localeCompare(String(b.name)));
    }

    const normalize = value => String(value || "")
      .normalize("NFD")
      .replace(/\p{M}/gu,"")
      .toLowerCase()
      .trim();

    const search = normalize(query);

    const rank = name => !search ? 0 :
      name === search ? 2 : name.startsWith(search) ? 1 : 0;

    return cityRecords
      .filter(city => normalize(city.name).includes(search))
      .sort((a,b) =>
        rank(normalize(b.name)) - rank(normalize(a.name)) ||
        (Number(b.population) || 0) - (Number(a.population) || 0) ||
        String(a.name).localeCompare(String(b.name))
      );
  }, [cityRecords, query, allowCustom]);

  // Reset when country changes
  useEffect(() => {
    if (!allowCustom) {
      setQuery("");
      setIsOpen(false);
    }
  }, [cityRecords, allowCustom]);

  // Close when disabled or loading
  useEffect(() => {
    if (disabled || loading) {
      setIsOpen(false);
    }
  }, [disabled, loading]);

  // Focus search input
  useEffect(() => {
    if (isOpen) {
      searchRef.current?.focus();
    }
  }, [isOpen]);

  // Close when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        setQuery("");
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
        setQuery("");
        triggerRef.current?.focus();
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [isOpen]);

  // Select only one city
  const handleSelectCity = (city) => {
    if (typeof onSelectAll === "function") {
      onSelectAll([city]);
    } else if (typeof onToggle === "function") {
      selectedIds.forEach((id) => {
        if (id !== city.geonameId) {
          onToggle(id);
        }
      });

      if (!selectedIds.includes(city.geonameId)) {
        onToggle(city.geonameId);
      }
    }

    setQuery("");
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  // Clear selected city
  const handleClearCity = () => {
    if (typeof onClear === "function") {
      onClear();
    } else if (typeof onToggle === "function") {
      selectedIds.forEach((id) => onToggle(id));
    }

    setQuery("");
    setIsOpen(false);
  };

  return (
    <div
      ref={dropdownRef}
      className="relative w-full min-w-0"
    >
      {/* Field label */}
      <label
        htmlFor={dropdownId}
        className="mb-2 block text-sm font-semibold text-black"
      >
        Select City
      </label>

      {/* Dropdown trigger */}
      <div className="relative">

        <button
          ref={triggerRef}
          id={dropdownId}
          type="button"
          disabled={disabled || loading}
          aria-expanded={isOpen}
          aria-controls={`${dropdownId}-panel`}
          onClick={() => {
            setQuery("");
            setIsOpen((previous) => !previous);
          }}
          className={`
            flex min-h-[48px] w-full items-center
            gap-3 rounded-xl border bg-white
            px-3.5 py-3 text-left text-sm
            transition-all duration-200
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-[#071B49]/20
            disabled:cursor-not-allowed
            disabled:opacity-50
            ${
              isOpen
                ? "border-[#071B49] ring-2 ring-[#071B49]/10"
                : "border-[#071B49]/20 hover:border-[#071B49]/50"
            }
            ${selectedCity ? "pr-16" : "pr-10"}
          `}
        >
          {loading ? (
            <Loader2
              size={18}
              className="shrink-0 animate-spin text-[#071B49]"
            />
          ) : (
            <MapPin
              size={18}
              className="shrink-0 text-[#071B49]"
            />
          )}

          <span
            className={`truncate ${
              selectedCity
                ? "font-medium text-black"
                : "text-black/50"
            }`}
          >
            {loading
              ? "Loading cities..."
              : selectedCity
              ? selectedCity.name
              : allowCustom ? "Select or type city" : "Choose a city"}
          </span>

          <ChevronDown
            size={17}
            className={`
              absolute right-3.5 shrink-0
              text-[#071B49] transition-transform
              duration-200
              ${isOpen ? "rotate-180" : ""}
            `}
          />
        </button>

        {/* Clear selection */}
        {selectedCity && !disabled && !loading && (
          <button
            type="button"
            aria-label="Clear selected city"
            title="Clear city"
            onClick={handleClearCity}
            className="
              absolute right-10 top-1/2
              -translate-y-1/2 rounded-md
              p-1 text-[#071B49]/60
              transition-colors
              hover:bg-[#071B49]/5
              hover:text-[#071B49]
            "
          >
            <X size={15} />
          </button>
        )}

      </div>

      {/* Dropdown panel */}
      {isOpen && !disabled && !loading && (
        <div
          id={`${dropdownId}-panel`}
          className="
            absolute left-0 right-0 top-full z-50
            mt-2 overflow-hidden rounded-xl
            border border-[#071B49]/15
            bg-white shadow-xl
          "
        >
          {/* Search field */}
          <div className="border-b border-[#071B49]/10 p-3">
            <div className="relative">

              <Search
                size={17}
                className="
                  pointer-events-none absolute
                  left-3 top-1/2 -translate-y-1/2
                  text-[#071B49]/60
                "
              />

              <input
                ref={searchRef}
                type="text"
                value={query}
                aria-label="Search cities"
                autoComplete="off"
                placeholder={allowCustom ? "Search or type any city..." : "Search city..."}
                maxLength={allowCustom ? 150 : undefined}
                onKeyDown={(event) => {
                  if (allowCustom && event.key === "Enter" && query.trim()) {
                    event.preventDefault();
                    handleSelectCity(filteredCities.find(city => city.name.toLowerCase() === query.trim().toLowerCase()) || { name: query.trim() });
                  }
                }}
                onChange={(event) =>
                  setQuery(event.target.value)
                }
                className="
                  w-full rounded-lg border
                  border-[#071B49]/15 bg-white
                  py-2.5 pl-9 pr-9 text-sm
                  text-black outline-none
                  placeholder:text-black/40
                  focus:border-[#071B49]
                "
              />

              {query && (
                <button
                  type="button"
                  aria-label="Clear city search"
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                  className="
                    absolute right-3 top-1/2
                    -translate-y-1/2
                    text-[#071B49]/60
                    hover:text-[#071B49]
                  "
                >
                  <X size={15} />
                </button>
              )}

            </div>
          </div>

          {allowCustom && query.trim() && !filteredCities.some(city => city.name.toLowerCase() === query.trim().toLowerCase()) && (
            <button type="button" className="block w-full border-b border-[#071B49]/10 px-4 py-3 text-left text-sm font-semibold text-[#071B49] break-words" onClick={() => handleSelectCity({ name: query.trim() })}>
              Use “{query.trim()}” as city
            </button>
          )}
          {/* City options */}
          <div
            className="
              max-h-64 overflow-y-auto
              overscroll-contain p-1.5
            "
          >
            {filteredCities.length === 0 ? (
              <div className="px-4 py-8 text-center">

                <MapPin
                  size={24}
                  className="mx-auto mb-2 text-[#071B49]/40"
                />

                <p className="text-sm font-medium text-black">
                  {allowCustom && suggestionsLoading ? "Loading suggestions…" : "No cities found"}
                </p>

                <p className="mt-1 text-xs text-black/50">
                  {allowCustom ? "Type any city or town and select Use." : "Try a different city name."}
                </p>

              </div>
            ) : (
              (allowCustom ? filteredCities.slice(0, visibleLimit) : filteredCities).map((city) => {
                const selected =
                  selectedCity?.geonameId ===
                  city.geonameId;

                return (
                  <button
                    key={city.geonameId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      handleSelectCity(city)
                    }
                    className={`
                      flex w-full items-center
                      justify-between gap-3
                      rounded-lg px-3 py-2.5
                      text-left text-sm
                      transition-colors
                      ${
                        selected
                          ? "bg-[#071B49] text-white"
                          : "text-black hover:bg-[#071B49]/5"
                      }
                    `}
                  >
                    <div className="min-w-0">

                      <p className="truncate font-medium">
                        {city.name}
                      </p>

                      {city.admin1 && (
                        <p
                          className={`mt-0.5 truncate text-xs ${
                            selected
                              ? "text-white/70"
                              : "text-black/45"
                          }`}
                        >
                          {city.admin1}
                        </p>
                      )}

                    </div>

                    {selected && (
                      <Check
                        size={17}
                        className="shrink-0"
                      />
                    )}

                  </button>
                );
              })
            )}
          </div>

          {/* Data attribution */}
          <div
            className="
              border-t border-[#071B49]/10
              px-3 py-2.5 text-center
              text-[10px] text-black/45
            "
          >
            {allowCustom && filteredCities.length > visibleLimit && (
      <button
        type="button"
        className="mb-2 block w-full rounded-lg border border-[#071B49]/15 px-3 py-2 text-xs font-semibold text-[#071B49]"
        onClick={() => setVisibleLimit(n => n + 200)}
      >
        Show more cities ({Math.min(visibleLimit, filteredCities.length)} of {filteredCities.length})
      </button>
    )}
            {dataSource === "GeoNames" ? <>City data by{" "}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#071B49] hover:underline"
            >
              GeoNames
            </a>
            {" · CC BY 4.0"}</> : dataSource === "CountriesNow" ? "City suggestions by CountriesNow" : "City suggestions unavailable"}
            {allowCustom && <p>Any city or town can be entered manually.</p>}
          </div>

        </div>
      )}

    </div>
  );
}

export default MultiCityDropdown;
