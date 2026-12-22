import { useEffect, useState } from "react";
import backendApi from "../api/backendApi";

export default function AdminUsage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function load(signal) {
    setLoading(true);
    try {
      const response = await backendApi.get("/daily-usage/admin", { signal });
      if (!signal?.aborted) { setData(response.data.data); setError(""); }
    } catch (err) {
      if (!signal?.aborted) setError(err.response?.data?.message || "Unable to load API usage.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, []);
  return <section className="rounded-xl border border-[#071B49] bg-white p-5 space-y-4">
    <div className="flex justify-between items-center gap-3">
      <h2 className="text-xl font-bold text-[#071B49]">API Usage & Worker Status</h2>
      <button type="button" onClick={() => load()} disabled={loading} className="rounded-lg bg-[#071B49] px-4 py-2 text-white disabled:opacity-50">Refresh</button>
    </div>
    {loading && <p>Loading usage…</p>}
    {error && <p role="alert">{error}</p>}
    {data && <>
      <p className="text-sm">Usage for {data.date} (UTC)</p>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          ["Global API requests", `${data.globalApiRequests} / ${data.globalApiLimit}`],
          ["Search requests", data.searchRequests], ["Details requests", data.detailsRequests],
          ["Qualified leads", data.generatedLeads], ["Search jobs", data.searchJobs],
          ["Failed requests", data.failedRequests], ["Website inspections", data.websiteInspections],
          ["Per-user daily lead cap", data.perUserLeadLimit],
        ].map(([label, value]) => <div key={label} className="rounded-lg border border-[#071B49] p-3">
          <p className="text-xs">{label}</p><p className="mt-2 text-xl font-bold text-[#071B49]">{value}</p>
        </div>)}
      </div>
      <p className="font-semibold">Worker: {data.worker?.ready ? "Ready" : "Unavailable"}</p>
      {!data.worker?.ready && <p className="text-sm">{data.worker?.reason}</p>}
      <p className="text-sm">Per-user API request cap: {data.perUserApiLimit} per day.</p>
      <div className="flex flex-wrap gap-3 text-sm">
        {Object.entries(data.jobStates || {}).map(([status, count]) => <span key={status} className="rounded border px-3 py-1">{status}: {count}</span>)}
      </div>
    </>}
  </section>;
}
