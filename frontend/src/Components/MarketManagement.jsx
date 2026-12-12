import React, { useEffect, useState } from "react";
import backendApi from "../api/backendApi";

import {
  Globe,
  Search,
  RefreshCw,
  CheckCircle,
  XCircle,
} from "lucide-react";

function MarketManagement() {
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingMarket, setUpdatingMarket] = useState(null);

  // Fetch All Markets
  const fetchMarkets = async (signal) => {
    try {
      setLoading(true);
      setError("");

      const response = await backendApi.get(
        "/markets/admin/all",
        { signal }
      );

      if (signal?.aborted) return;

      if (
        response.data?.success !== true ||
        !Array.isArray(response.data?.data)
      ) {
        throw new Error("Invalid market response.");
      }

      setMarkets(response.data.data);

    } catch (err) {
      if (signal?.aborted) return;

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load markets."
      );

    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    fetchMarkets(controller.signal);

    return () => controller.abort();
  }, []);

  // Enable or Disable Market
  const handleMarketStatus = async (market) => {
    if (updatingMarket || loading) return;

    const enabled = !market.enabled;

    const action = enabled
      ? "enable"
      : "disable";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${market.niche} in ${market.country}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingMarket(market._id);
      setError("");
      setSuccess("");

      const response = await backendApi.patch(
        `/markets/admin/${market._id}/status`,
        { enabled }
      );

      if (
        response.data?.success !== true ||
        !response.data?.data
      ) {
        throw new Error("Unable to update market.");
      }

      setMarkets((previous) =>
        previous.map((item) =>
          item._id === market._id
            ? response.data.data
            : item
        )
      );

      setSuccess(
        response.data.message ||
        "Market status updated successfully!"
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to update market status."
      );

    } finally {
      setUpdatingMarket(null);
    }
  };

  // Market Statistics
  const totalMarkets = markets.length;

  const enabledMarkets = markets.filter(
    (market) => market.enabled
  ).length;

  const disabledMarkets =
    totalMarkets - enabledMarkets;

  const totalCountries = new Set(
    markets.map((market) => market.countryCode)
  ).size;

  // Search and Filter Markets
  const filteredMarkets = markets.filter(
    (market) => {
      const query = search.trim().toLowerCase();

      const matchesSearch = [
        market.country,
        market.countryCode,
        market.niche,
        market.nicheCode,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "enabled" && market.enabled) ||
        (statusFilter === "disabled" && !market.enabled);

      return matchesSearch && matchesStatus;
    }
  );

  const stats = [
    {
      title: "Total Countries",
      value: totalCountries,
      icon: Globe,
    },
    {
      title: "Total Markets",
      value: totalMarkets,
      icon: Globe,
    },
    {
      title: "Enabled Markets",
      value: enabledMarkets,
      icon: CheckCircle,
    },
    {
      title: "Disabled Markets",
      value: disabledMarkets,
      icon: XCircle,
    },
  ];

  return (
    <section className="space-y-6">

      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-2xl font-bold text-[#071B49]">
            Market Management
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Manage supported countries and business niches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchMarkets()}
          disabled={loading || !!updatingMarket}
          className="flex items-center gap-2 rounded-xl bg-[#071B49] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={loading ? "animate-spin" : ""}
          />

          Refresh Markets
        </button>

      </div>

      {/* Market Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">

                <div>
                  <p className="text-sm text-gray-500">
                    {stat.title}
                  </p>

                  <h3 className="mt-3 text-3xl font-bold text-[#071B49]">
                    {loading ? "..." : stat.value}
                  </h3>
                </div>

                <div className="rounded-xl bg-[#071B49] p-3 text-white">
                  <Icon size={25} />
                </div>

              </div>
            </div>
          );
        })}

      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
        >
          {error}
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-700"
        >
          {success}
        </div>
      )}

      {/* Market Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

        {/* Table Header */}
        <div className="border-b border-gray-200 p-6">

          <h3 className="text-xl font-bold text-[#071B49]">
            Country-Niche Matrix
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            Enable or disable available business markets.
          </p>

          {/* Search and Status Filter */}
          <div className="mt-5 flex flex-wrap gap-4">

            <div className="relative flex-1 min-w-[220px]">

              <Search
                size={18}
                className="absolute left-4 top-3.5 text-gray-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search country or niche..."
                className="w-full rounded-lg border border-gray-300 py-3 pl-11 pr-4 outline-none focus:border-[#071B49]"
              />

            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value)
              }
              className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-[#071B49] outline-none focus:border-[#071B49]"
            >
              <option value="all">All Markets</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>

          </div>

        </div>

        {/* Table Content */}
        {loading ? (
          <p className="p-8 text-center text-gray-500">
            Loading markets...
          </p>

        ) : filteredMarkets.length === 0 ? (
          <p className="p-8 text-center text-gray-500">
            {error
              ? "Markets could not be loaded."
              : "No markets found."}
          </p>

        ) : (
          <div className="overflow-x-auto">

            <table className="w-full text-left">

              <thead className="bg-[#071B49] text-sm text-white">
                <tr>
                  <th className="p-4">Country</th>
                  <th className="p-4">Country Code</th>
                  <th className="p-4">Business Niche</th>
                  <th className="p-4">Niche Code</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>

              <tbody>

                {filteredMarkets.map((market) => (
                  <tr
                    key={market._id}
                    className="border-b border-gray-100 hover:bg-slate-50"
                  >

                    <td className="p-4 font-semibold text-[#071B49]">
                      {market.country}
                    </td>

                    <td className="p-4 text-gray-700">
                      {market.countryCode}
                    </td>

                    <td className="p-4 text-gray-700">
                      {market.niche}
                    </td>

                    <td className="p-4 text-sm text-gray-500">
                      {market.nicheCode}
                    </td>

                    <td className="p-4">

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          market.enabled
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {market.enabled
                          ? "ENABLED"
                          : "DISABLED"}
                      </span>

                    </td>

                    <td className="p-4">

                      <button
                        type="button"
                        onClick={() =>
                          handleMarketStatus(market)
                        }
                        disabled={!!updatingMarket || loading}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                          market.enabled
                            ? "border border-[#071B49] bg-white text-[#071B49] hover:bg-slate-100"
                            : "bg-[#071B49] text-white hover:bg-blue-900"
                        }`}
                      >
                        {updatingMarket === market._id
                          ? "Updating..."
                          : market.enabled
                          ? "Disable"
                          : "Enable"}
                      </button>

                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>
        )}

        {/* Table Footer */}
        <div className="border-t border-gray-200 p-4 text-sm text-gray-500">
          Showing {filteredMarkets.length} of {totalMarkets} markets
        </div>

      </div>

    </section>
  );
}

export default MarketManagement;
