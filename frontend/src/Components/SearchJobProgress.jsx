import React, { useState } from "react";
import backendApi from "../api/backendApi";

function SearchJobProgress({
  job,
  results = [],
  error = "",
  isRunning = false,
  onCancel,
  onRetry,
  loading = false,
  availability = null,
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("city");
  const [savedFilter, setSavedFilter] = useState("all");
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const showDetails = async (result, inspect = false) => {
    if (detailsLoading) return;
    setDetailsLoading(true);
    setDetailsError("");
    setDetails({ resultId: result._id });
    try {
      const response = await backendApi.get(`/search-jobs/${job._id}/results/${result._id}/details`, {
        params: inspect ? { inspect: "true" } : {},
      });
      setDetails({ resultId: result._id, business: response.data.data, inspection: response.data.inspection });
    } catch (err) {
      setDetailsError(err.response?.data?.message || "Unable to load details.");
    } finally { setDetailsLoading(false); }
  };

  const [savingLeads, setSavingLeads] = useState({});
  const [savedLeads, setSavedLeads] = useState({});
  const [saveErrors, setSaveErrors] = useState({});

  const handleSaveLead = async (result) => {
    const id = result.googlePlaceId;

    if (!id || savingLeads[id] || savedLeads[id] || result.savedToMyLeads) {
      return;
    }

    setSavingLeads((prev) => ({
      ...prev,
      [id]: true,
    }));

    setSaveErrors((prev) => ({
      ...prev,
      [id]: "",
    }));

    try {
      await backendApi.post("/leads", {
        googlePlaceId: id,
        country: result.country,
        city: result.city,
        niche: result.niche,
        source: "Google Places",
        status: "New Lead",
      });

      setSavedLeads((prev) => ({
        ...prev,
        [id]: true,
      }));

    } catch (error) {
      if (
        error.response?.status === 409 &&
        error.response?.data?.lead?.googlePlaceId === id
      ) {
        setSavedLeads((prev) => ({
          ...prev,
          [id]: true,
        }));
      } else {
        setSaveErrors((prev) => ({
          ...prev,
          [id]:
            error.response?.data?.message ||
            "Unable to save lead.",
        }));
      }
    } finally {
      setSavingLeads((prev) => ({
        ...prev,
        [id]: false,
      }));
    }
  };

  const visibleResults = results.filter(result => {
    const saved = Boolean(savedLeads[result.googlePlaceId] || result.savedToMyLeads);
    return (savedFilter === "all" || (savedFilter === "saved" ? saved : !saved)) &&
      [result.country, result.city, result.niche, result.googlePlaceId].some(value =>
        String(value || "").toLowerCase().includes(query.toLowerCase().trim()));
  }).sort((a, b) => String(a[sort] || "").localeCompare(String(b[sort] || "")));

  if (!job && !error) return null;

  const progress = Math.max(
    0,
    Math.min(100, job?.progress || 0)
  );

  return (
    <div className="mt-8 space-y-5 rounded-xl border border-[#071B49] bg-white p-6">

      <h2 className="text-xl font-bold text-[#071B49]">
        Background Search
      </h2>

      {error && (
        <p className="text-sm text-black">
          {error}
        </p>
      )}

      {job && (
        <>
          <div className="flex justify-between">
            <span className="font-semibold text-[#071B49]">
              {job.status.toUpperCase()}
            </span>

            <span>{progress}%</span>
          </div>

          <div className="h-3 overflow-hidden rounded-full border border-[#071B49]">
            <div
              className="h-full bg-[#071B49] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              ["Requested Leads", job.requestedLeads],
              ["Qualified Leads", job.totalLeads],
              ["Selected Cities", job.totalCities],
              ["Processed Cities", job.processedCities],
              ["API Requests", job.apiRequests],
              ["Candidates", job.totalCandidates],
              ["Rejected", job.rejectedCandidates],
              ["Duplicates", job.duplicateCandidates],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-[#071B49] p-4"
              >
                <p className="text-xs text-black">
                  {label}
                </p>

                <h3 className="mt-2 text-2xl font-bold text-[#071B49]">
                  {value ?? 0}
                </h3>
              </div>
            ))}
          </div>

          {job.currentCity && (
            <p className="text-sm text-black">
              Current City: {job.currentCity}
            </p>
          )}

          {job.shortfallReason && (
            <p className="text-sm text-black">
              {job.shortfallReason}
            </p>
          )}

          {job.errorMessage && (
            <p className="text-sm text-black">
              {job.errorMessage}
            </p>
          )}

          {(isRunning || job.status === "paused") && (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white"
            >
              Cancel Search
            </button>
          )}

          {["failed", "cancelled", "paused"].includes(job.status) && (
            <button
              type="button"
              onClick={onRetry}
              disabled={
                loading || availability?.ready !== true ||
                (job.retryCount ?? 0) >= (job.maxRetries ?? 3)
              }
              className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Resuming..." : "Resume Search"}
            </button>
          )}

          {["failed", "cancelled", "paused"].includes(job.status) && (
            <p className="text-xs text-black">
              Retry attempts: {job.retryCount ?? 0} / {job.maxRetries ?? 3}
            </p>
          )}

          {job.status === "partial" && (
            <p className="text-sm font-semibold">Partial results: {job.totalLeads} of {job.requestedLeads} requested leads.</p>
          )}

          {results.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h3 className="font-bold text-[#071B49]">Qualified Results ({results.length})</h3>
                <span className="text-xs">Google Maps · live details on request</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input aria-label="Filter results" placeholder="Search city, country or niche" value={query}
                  onChange={e => setQuery(e.target.value)} className="rounded-lg border border-[#071B49] p-2"/>
                <select aria-label="Sort results" value={sort} onChange={e => setSort(e.target.value)}
                  className="rounded-lg border border-[#071B49] p-2">
                  <option value="city">Sort by city</option><option value="country">Sort by country</option><option value="niche">Sort by niche</option>
                </select>
                <select aria-label="Saved filter" value={savedFilter} onChange={e => setSavedFilter(e.target.value)}
                  className="rounded-lg border border-[#071B49] p-2">
                  <option value="all">All results</option><option value="saved">Saved</option><option value="unsaved">Not saved</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#071B49] text-white"><tr>
                    {["Country", "City", "Niche", "Details", "Action"].map(label => <th key={label} className="p-3">{label}</th>)}
                  </tr></thead>
                  <tbody>{visibleResults.map(result => {
                    const saved = savedLeads[result.googlePlaceId] || result.savedToMyLeads;
                    return <tr key={result._id} className="border-b border-slate-200">
                      <td className="p-3">{result.country}</td><td className="p-3">{result.city}</td><td className="p-3">{result.niche}</td>
                      <td className="p-3">
                        <button type="button" disabled={detailsLoading} onClick={() => showDetails(result)} className="underline text-[#071B49]">Load details</button>
                        <a className="mt-1 block underline text-[#071B49]" target="_blank" rel="noopener noreferrer"
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(result.niche + " in " + result.city)}&query_place_id=${encodeURIComponent(result.googlePlaceId)}`}>Google Maps</a>
                      </td>
                      <td className="p-3">
                        <button type="button" onClick={() => handleSaveLead(result)} disabled={saved || savingLeads[result.googlePlaceId]}
                          className="rounded-lg bg-[#071B49] px-3 py-2 text-white disabled:opacity-50">
                          {saved ? "Saved" : savingLeads[result.googlePlaceId] ? "Saving..." : "Add to My Leads"}
                        </button>
                        {saveErrors[result.googlePlaceId] && <p className="mt-1 text-xs">{saveErrors[result.googlePlaceId]}</p>}
                      </td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              {visibleResults.length === 0 && <p>No matching results.</p>}
              {details && (
                <div className="rounded-lg border border-[#071B49] p-4" role="region" aria-label="Live business details">
                  <div className="flex justify-between gap-3"><h3 className="font-bold">Live business details</h3>
                    <button type="button" disabled={detailsLoading} onClick={() => { setDetails(null); setDetailsError(""); }} className="underline">Close</button>
                  </div>
                  {detailsLoading && <p>Loading details…</p>}
                  {detailsError && <p role="alert">{detailsError}</p>}
                  {details.business && <>
                    <p className="mt-2 font-semibold">{details.business.name}</p>
                    <p>{details.business.address || "Address unavailable"}</p>
                    <p>Phone: {details.business.phone || "Not listed"}</p>
                    <p>Website: {details.business.website || "Not listed"}</p>
                    <p>Status: {details.business.businessStatus || "Unknown"}</p>
                    <p className="text-xs mt-2">Google Maps · not stored or exported</p>
                    {availability?.ready && <button type="button" disabled={detailsLoading}
                      onClick={() => showDetails({ _id: details.resultId }, true)} className="mt-2 underline text-[#071B49]">Recheck website evidence (uses another API request)</button>}
                  </>}
                  {details.inspection && <div className="mt-3 border-t pt-3 space-y-2">
                    <h4 className="font-semibold text-[#071B49]">Website Evidence</h4>
                    {details.inspection.success === false ? <p role="status">{details.inspection.message || "Inspection unavailable."}</p> : <>
                      <p>Inspected: {details.inspection.inspectedAt ? new Date(details.inspection.inspectedAt).toLocaleString() : "Unknown"}</p>
                      <p>Published WhatsApp contact: {details.inspection.whatsappNumber || "Not detected"}</p>
                      <p>WhatsApp operation: {({
                        manual_claim: "Human support claimed by website (not verified)",
                        automated_claim: "Automation claimed by website (not verified)",
                        conflicting_claim: "Conflicting published claims",
                      })[details.inspection.whatsappOperationClaim] || "Unknown"}</p>
                      {details.inspection.whatsappClaimExcerpt && <p className="text-sm">Published wording: “{details.inspection.whatsappClaimExcerpt}”</p>}
                      {details.inspection.whatsappEvidenceUrl && <p className="break-all text-sm">Contact source: {details.inspection.whatsappEvidenceUrl}</p>}
                      <p>Known chat widgets: {details.inspection.chatWidgetStatus === "not_detected_static"
                        ? "Not detected on inspected static pages"
                        : details.inspection.chatWidgets?.map(widget => widget.name).join(", ") || "Unknown"}</p>
                      {details.inspection.chatWidgets?.map(widget => <p key={widget.name} className="text-xs break-all">{widget.name} · {widget.type.replaceAll("_", " ")} · {widget.pageUrl}</p>)}
                      <p>Pages inspected: {details.inspection.pagesInspected?.length || 0}</p>
                      {details.inspection.pagesInspected?.map(page => <p key={page.url} className="text-xs break-all">{page.url}</p>)}
                      {details.inspection.inspectionComplete === false && <p>Inspection incomplete; uninspected pages may contain other signals.</p>}
                      <p className="text-xs">Static evidence only; account activity, actual manual operation and chatbot absence remain unverified.</p>
                    </>}
                  </div>}
                </div>
              )}
              <p className="text-xs">Qualified Google Places records cannot be exported. Manual leads can still be exported from My Leads.</p>
            </div>
          )}

        </>
      )}
    </div>
  );
}

export default SearchJobProgress;
