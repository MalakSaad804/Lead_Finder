import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  FileSpreadsheet,
  RefreshCw,
  FolderOpen,
} from "lucide-react";

import backendApi from "../api/backendApi";
import StatCard from "../Components/StatCard";

function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch Real Export History
  const fetchHistory = useCallback(async (signal) => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      if (!token) {
        throw new Error("Please login again.");
      }

      const { data } = await backendApi.get("/export-history", {
        signal,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (signal?.aborted) return;

      const records = [
        data,
        data?.exportHistory,
        data?.exportHistories,
        data?.history,
        data?.exports,
        data?.data,
        data?.data?.history,
        data?.data?.exportHistory,
      ].find(Array.isArray);

      if (!records) {
        throw new Error("Invalid export history response.");
      }

      setHistory(records);
    } catch (err) {
      if (signal?.aborted) return;

      setHistory([]);
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load export history."
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchHistory(controller.signal);

    return () => controller.abort();
  }, [fetchHistory]);

  // Statistics
  const csvCount = history.filter(
    (item) => String(item.fileType).toUpperCase() === "CSV"
  ).length;

  const xlsxCount = history.filter(
    (item) => String(item.fileType).toUpperCase() === "XLSX"
  ).length;

  const totalRows = history.reduce(
    (sum, item) => sum + (Number(item.totalLeads) || 0),
    0
  );

  // Format Date
  const formatDate = (value) => {
    if (!value) return "Unavailable";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Unavailable"
      : date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#071B49] p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">

        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Export History
          </h1>

          <p className="mt-2 text-sm text-white/80">
            Track your previous CSV and Excel exports.
          </p>
        </div>

        <Link
          to="/leads"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#071B49] hover:bg-slate-100"
        >
          <Download size={18} />
          Export Leads
        </Link>

      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Exports"
          value={loading || error ? "-" : history.length}
        />

        <StatCard
          title="CSV Exports"
          value={loading || error ? "-" : csvCount}
        />

        <StatCard
          title="Excel Exports"
          value={loading || error ? "-" : xlsxCount}
        />

        <StatCard
          title="Rows Exported"
          value={loading || error ? "-" : totalRows}
        />

      </div>

      {/* History Panel */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-6">

          <div>
            <h2 className="text-xl font-semibold text-[#071B49]">
              Recent Exports
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Your recorded export activity.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => fetchHistory()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-[#071B49] hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

        </div>

        {/* Loading */}
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading export history...
          </div>

        ) : error ? (

          <div role="alert" className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>

        ) : history.length === 0 ? (

          <div className="p-12 text-center">

            <FolderOpen
              size={44}
              className="mx-auto mb-4 text-[#071B49]"
            />

            <h3 className="text-xl font-semibold text-[#071B49]">
              No Export History
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Your CSV and Excel exports will appear here.
            </p>

            <Link
              to="/leads"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#071B49] px-5 py-3 text-sm font-semibold text-white"
            >
              <Download size={17} />
              Go to My Leads
            </Link>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[700px] text-left text-sm">

              <thead className="border-b border-slate-200 bg-slate-50 text-[#071B49]">
                <tr>
                  <th className="px-6 py-4 font-semibold">
                    File Name
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Format
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Export Date
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Total Leads
                  </th>

                  <th className="px-6 py-4 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {history.map((item, index) => (
                  <tr
                    key={item._id || item.id || index}
                    className="transition hover:bg-slate-50"
                  >

                    <td className="px-6 py-4">

                      <div className="flex items-center gap-3">

                        <div className="shrink-0 rounded-xl bg-[#071B49]/5 p-3 text-[#071B49]">
                          <FileSpreadsheet size={21} />
                        </div>

                        <span className="break-all font-semibold text-[#071B49]">
                          {item.fileName || "Export file"}
                        </span>

                      </div>

                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-[#071B49]">
                        {item.fileType || "Unknown"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      {formatDate(item.createdAt || item.exportedAt)}
                    </td>

                    <td className="px-6 py-4 font-semibold text-[#071B49]">
                      {item.totalLeads ?? "—"}
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-full bg-[#071B49]/5 px-3 py-1 text-xs font-semibold text-[#071B49]">
                        Recorded
                      </span>
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

      </div>

    </div>
  );
}

export default History;