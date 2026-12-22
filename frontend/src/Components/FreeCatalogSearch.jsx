import { useState } from "react";
import backendApi from "../api/backendApi";
import useMarkets from "../hooks/useMarkets";
import useCities from "../hooks/useCities";
import useSearch from "../hooks/useSearch";
import MultiCityDropdown from "./MultiCityDropdown";

const FREE_NICHES = new Set(["REAL_ESTATE", "CLINICS"]);

export default function FreeCatalogSearch() {
  const { filters, handleFilterChange, toggleCity, selectAllCities, clearCities, resetFilters } = useSearch();
  const { countries, loading: countriesLoading, error: countriesError, retryCountries } = useMarkets();
  const { cityRecords, loading: citiesLoading, error: citiesError } = useCities(filters.country);
  const [requestedLeads, setRequestedLeads] = useState(50);
  const [websiteListedOnly, setWebsiteListedOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const market = countries.find(country => country.country === filters.country);
  const niches = (market?.niches || []).filter(n => FREE_NICHES.has(n.nicheCode));
  const clear = () => { setResult(null); setError(""); };
  const disabled = loading || countriesLoading || citiesLoading;
  const handleSubmit = async event => {
    event.preventDefault();
    if (disabled || !filters.country || !filters.cityIds.length || !filters.niche) return;
    clear();
    setLoading(true);
    try {
      const { data } = await backendApi.post("/free-catalog", {
        country: filters.country, niche: filters.niche, cityIds: filters.cityIds, requestedLeads, websiteListedOnly,
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to search the free catalog.");
    } finally { setLoading(false); }
  };
  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <main className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold text-[#071B49]">Search Leads</h1>
          <p className="mt-2 text-gray-600">Free OpenStreetMap catalog · no Google Places API requests</p>
        </header>
        <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-[#071B49] bg-white p-6 md:p-8">
          <h2 className="text-xl font-bold text-[#071B49]">Search Filters</h2>
          <div className="grid gap-6 md:grid-cols-3">
            <label className="space-y-2 text-sm font-semibold text-[#071B49]">
              <span>Select Country</span>
              <select className="block w-full rounded-lg border border-[#071B49] bg-white p-3 font-normal" disabled={disabled}
                value={filters.country} onChange={e => { handleFilterChange("country", e.target.value); clear(); }}>
                <option value="">Select Country</option>
                {countries.map(c => <option key={c.countryCode} value={c.country}>{c.country}</option>)}
              </select>
            </label>
            <MultiCityDropdown cityRecords={cityRecords} selectedIds={filters.cityIds}
              onToggle={id => { toggleCity(id); clear(); }}
              onSelectAll={records => { selectAllCities(records); clear(); }}
              onClear={() => { clearCities(); clear(); }} loading={citiesLoading}
              disabled={disabled || !filters.country || !!citiesError} />
            <label className="space-y-2 text-sm font-semibold text-[#071B49]">
              <span>Business Niche</span>
              <select className="block w-full rounded-lg border border-[#071B49] bg-white p-3 font-normal"
                disabled={disabled || !filters.country}
                value={filters.niche} onChange={e => { handleFilterChange("niche", e.target.value); clear(); }}>
                <option value="">Select Business Niche</option>
                {niches.map(n => <option key={n.nicheCode} value={n.niche}>{n.niche}</option>)}
              </select>
            </label>
          </div>
          {countriesError && <p role="alert">{countriesError} <button type="button" className="underline" onClick={retryCountries}>Retry</button></p>}
          {citiesError && <p role="alert">{citiesError}</p>}
          {filters.country && !niches.length && <p className="text-sm">Free catalog currently supports Real Estate and Clinics in enabled markets.</p>}
          <fieldset disabled={disabled} className="space-y-3">
            <legend className="mb-2 text-sm font-semibold text-[#071B49]">Requested Leads</legend>
            <div className="flex flex-wrap gap-2">
              {[10, 20, 50, 100, 150, 200].map(n => <button key={n} type="button" onClick={() => { setRequestedLeads(n); clear(); }}
                aria-pressed={requestedLeads === n}
                className={"rounded-lg border border-[#071B49] px-4 py-2 text-sm " + (requestedLeads === n ? "bg-[#071B49] text-white" : "bg-white text-[#071B49]")}>{n}</button>)}
            </div>
            <p className="text-sm">Only businesses with a published WhatsApp tag are shown. Actual matches depend on the imported data.</p>
          </fieldset>
          <label className="flex items-center gap-2 text-sm font-semibold text-[#071B49]">
            <input type="checkbox" checked={websiteListedOnly} disabled={loading} onChange={e => { setWebsiteListedOnly(e.target.checked); clear(); }} />
            Website listed in source (not independently inspected)
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={disabled || !filters.country || !filters.cityIds.length || !filters.niche}
              className="rounded-lg bg-[#071B49] px-6 py-3 font-semibold text-white disabled:opacity-50">{loading ? "Searching…" : "Search Leads"}</button>
            <button type="button" disabled={loading} onClick={() => { resetFilters(); setRequestedLeads(50); setWebsiteListedOnly(false); clear(); }}
              className="rounded-lg border border-[#071B49] px-6 py-3 font-semibold text-[#071B49]">Reset Filters</button>
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </form>
        <p className="text-sm text-[#071B49]">Data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors (ODbL)</a> · Locations are matched to nearby catalog cities; country may be inferred if the OSM country tag is absent. WhatsApp activity and chatbot status are not verified.</p>
        {result && <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#071B49]">Published WhatsApp Results ({result.data?.length || 0})</h2>
          {result.message && <p role="status" className="rounded-lg border border-[#071B49] bg-white p-4 text-sm">{result.message}</p>}
          {result.importedAt && <p className="text-sm">Catalog imported: {new Date(result.importedAt).toLocaleDateString()}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {(result.data || []).map(business => <article key={business.id} className="space-y-3 rounded-xl border border-[#071B49] bg-white p-5">
              <h3 className="text-xl font-bold text-[#071B49]">{business.name}</h3>
              <p className="text-sm">{business.niche} · Near {business.city} ({business.cityDistanceKm} km from city center)</p>
              <div className="rounded-lg border border-[#071B49] p-3">
                <p className="text-sm font-semibold text-[#071B49]">Published WhatsApp</p>
                <p className="mt-1 text-xl font-bold text-[#071B49]">{business.whatsappNumber}</p>
                <p className="text-xs">From the OSM contact:whatsapp tag. Not independently verified.</p>
              </div>
              {business.address && <p className="text-sm">Address: {business.address}</p>}
              <p className="break-all text-sm">Website: {business.website ?
                <a href={business.website} target="_blank" rel="noopener noreferrer" className="underline">{business.website}</a> : "Not listed"}</p>
              <p className="text-xs">Website inspection: Not performed · WhatsApp type: Unknown · Chatbot status: Unknown</p>
              <div className="flex flex-wrap gap-2">
                <a href={business.mapLink} target="_blank" rel="noopener noreferrer"
                  className="rounded-lg bg-[#071B49] px-4 py-2 text-sm font-semibold text-white">View Google Maps ↗</a>
                <a href={business.sourceUrl} target="_blank" rel="noopener noreferrer"
                  className="rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold text-[#071B49]">OpenStreetMap source ↗</a>
              </div>
            </article>)}
          </div>
        </section>}
      </main>
    </div>
  );
}
