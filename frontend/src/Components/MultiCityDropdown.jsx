import React, { useState, useMemo, useEffect } from "react";

import {
  ChevronDown,
  Search,
  Check,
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
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("");

  useEffect(() => {
    setQuery("");
    setRegion("");
    setIsOpen(false);
  }, [cityRecords]);

  useEffect(() => {
    if (disabled || loading) {
      setIsOpen(false);
    }
  }, [disabled, loading]);

  // Available States and Regions
  const regions = useMemo(() => {
    return [
      ...new Set(
        cityRecords
          .map((city) => city.admin1)
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [cityRecords]);

  // Selected City IDs
  const selectedSet = useMemo(
    () => new Set(selectedIds),
    [selectedIds]
  );

  // Filter Cities
  const filteredCities = useMemo(() => {
    const search = query.trim().toLowerCase();

    return cityRecords.filter((city) => {
      const matchesSearch =
        city.name.toLowerCase().includes(search);

      const matchesRegion =
        !region || city.admin1 === region;

      return matchesSearch && matchesRegion;
    });
  }, [cityRecords, query, region]);

  // Group Cities by State or Region
  const groupedCities = useMemo(() => {
    const groups = new Map();

    for (const city of filteredCities) {
      const group = city.admin1 || "Other";

      if (!groups.has(group)) {
        groups.set(group, []);
      }

      groups.get(group).push(city);
    }

    return [...groups.entries()].sort(
      (a, b) => a[0].localeCompare(b[0])
    );
  }, [filteredCities]);

  const selectedCities = cityRecords.filter(
    (city) => selectedSet.has(city.geonameId)
  );

  return (
    <div className="relative">

      {/* Label */}
      <label className="mb-2 block text-sm font-semibold text-[#071B49]">
        Select Cities
      </label>

      {/* Dropdown Button */}
      <button
        type="button"
        disabled={disabled || loading}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
        className="flex w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-4 py-3 text-left text-[#071B49] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>
          {loading
            ? "Loading Cities..."
            : selectedIds.length > 0
            ? `${selectedIds.length} cities selected`
            : "Select Cities"}
        </span>

        <ChevronDown
          size={18}
          className={`transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Selected City Tags */}
      {selectedCities.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">

          {selectedCities.slice(0, 5).map((city) => (
            <div
              key={city.geonameId}
              className="flex items-center gap-2 rounded-lg bg-[#071B49] px-3 py-1.5 text-xs text-white"
            >
              {city.name}

              <button
                type="button"
                disabled={disabled || loading}
                aria-label={`Remove ${city.name}`}
                onClick={() => onToggle(city.geonameId)}
              >
                <X size={14} />
              </button>
            </div>
          ))}

          {selectedCities.length > 5 && (
            <span className="rounded-lg border border-[#071B49] px-3 py-1.5 text-xs text-[#071B49]">
              +{selectedCities.length - 5} more
            </span>
          )}

        </div>
      )}

      {/* Dropdown Panel */}
      {isOpen && !disabled && !loading && (
        <>
          {/* Background Blur */}
          <div
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          />

          <div className="absolute left-0 right-0 z-50 mt-2 min-w-[260px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl">

            {/* Search Input */}
            <div className="border-b border-gray-200 p-3">

              <div className="relative">

                <Search
                  size={18}
                  className="absolute left-3 top-3 text-gray-400"
                />

                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search cities..."
                  className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-3 outline-none focus:border-[#071B49]"
                />

              </div>

              {/* State and Region Filter */}
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#071B49]"
              >
                <option value="">
                  All States / Regions
                </option>

                {regions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              {/* Select All and Clear All */}
              <div className="mt-3 flex flex-wrap gap-2">

                <button
                  type="button"
                  disabled={filteredCities.length === 0}
                  onClick={() => onSelectAll(filteredCities)}
                  className="rounded-lg bg-[#071B49] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {region || query.trim() ? "Select Matching Cities" : "Select All Cities"}
                </button>

                <button
                  type="button"
                  onClick={onClear}
                  className="rounded-lg border border-[#071B49] px-3 py-2 text-xs font-semibold text-[#071B49]"
                >
                  Clear All
                </button>

              </div>

            </div>

            {/* Grouped City Options */}
            <div className="max-h-72 overflow-y-auto">

              {groupedCities.length === 0 ? (
                <p className="p-5 text-center text-sm text-gray-500">
                  No cities found.
                </p>
              ) : (
                groupedCities.map(([group, cities]) => (
                  <div key={group}>

                    <div className="sticky top-0 bg-gray-100 px-4 py-2 text-xs font-bold uppercase text-[#071B49]">
                      {group}
                    </div>

                    {cities.map((city) => {
                      const selected = selectedSet.has(
                        city.geonameId
                      );

                      return (
                        <button
                          key={city.geonameId}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onToggle(city.geonameId)}
                          className={`flex w-full items-center justify-between border-b border-gray-100 px-4 py-3 text-left text-sm ${
                            selected
                              ? "bg-[#071B49] text-white"
                              : "bg-white text-[#071B49] hover:bg-blue-50"
                          }`}
                        >
                          <span>{city.name}</span>

                          {selected && <Check size={17} />}

                        </button>
                      );
                    })}

                  </div>
                ))
              )}

            </div>

            {/* Dropdown Footer */}
            <div className="border-t border-gray-200 bg-gray-50 p-3">

              <p className="text-xs text-gray-600">
                {selectedIds.length} selected / {cityRecords.length} cities
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {filteredCities.length} matching cities
              </p>

              {selectedIds.length > 100 && (
                <p className="mt-2 text-xs text-amber-700">
                  Large searches may take longer and cost more.
                </p>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="mt-3 w-full rounded-lg bg-[#071B49] py-2 text-sm font-semibold text-white"
              >
                Done
              </button>

              <p className="mt-2 text-center text-xs text-gray-500">
                City data by{" "}
                <a
                  href="https://www.geonames.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  GeoNames
                </a>
                {" "}(CC BY 4.0)
              </p>

            </div>

          </div>
        </>
      )}

    </div>
  );
}

export default MultiCityDropdown;
