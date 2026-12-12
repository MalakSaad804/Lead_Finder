import React from "react";

function SearchJobProgress({
  job,
  results = [],
  error = "",
  isRunning = false,
  onCancel,
  onRetry,
  loading = false,
}) {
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

          {isRunning && (
            <button
              type="button"
              onClick={onCancel}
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
                loading ||
                (job.retryCount ?? 0) >= (job.maxRetries ?? 3)
              }
              className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Retrying..." : "Retry Search"}
            </button>
          )}

          {["failed", "cancelled", "paused"].includes(job.status) && (
            <p className="text-xs text-black">
              Retry attempts: {job.retryCount ?? 0} / {job.maxRetries ?? 3}
            </p>
          )}

          {results.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-bold text-[#071B49]">
                Qualified Results ({results.length})
              </h3>

              <p className="text-xs text-black">
                Google Maps
              </p>

              {results.map((result) => (
                <div
                  key={result._id}
                  className="rounded-lg border border-[#071B49] p-4"
                >
                  <p>Country: {result.country}</p>
                  <p>City: {result.city}</p>
                  <p>Niche: {result.niche}</p>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${result.niche} in ${result.city}`
                    )}&query_place_id=${encodeURIComponent(
                      result.googlePlaceId
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block rounded-lg bg-[#071B49] px-4 py-2 text-sm text-white"
                  >
                    View Google Maps
                  </a>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default SearchJobProgress;

