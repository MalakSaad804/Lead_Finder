import { Search, ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

import React, { useEffect, useState } from "react";
import StatCard from "../Components/StatCard";
import ReusableTable from "../Components/ReusableTable";
import ReusableModal from "../Components/ReusableModal";
import backendApi from "../api/backendApi";
import { useAuth } from "../context/AuthContext";

const initialFormData = {
  name: "",
  country: "",
  city: "",
  niche: "",
};

function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const token = sessionStorage.getItem("leadFinderToken");
  const isAuthenticated = Boolean(user && token);

  const [isModalOpen, setIsModalOpen] = useState(false);

  // Dashboard Statistics
  const [dashboardData, setDashboardData] = useState({
    totalLeads: 0,
    hotLeads: 0,
  });

  const [dashboardLoading, setDashboardLoading] =
    useState(true);

  const [dashboardError, setDashboardError] =
    useState("");

  const [recentLeads, setRecentLeads] = useState([]);

  // Manual Lead Form
  const [formData, setFormData] = useState({
    ...initialFormData,
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Authentication Configuration
  const getAuthConfig = () => {
    const token = sessionStorage.getItem(
      "leadFinderToken"
    );

    if (!token) {
      throw new Error(
        "Please login again. Authentication token not found."
      );
    }

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  // Check Google Places Lead
  const isGoogleLead = (lead) =>
    lead.source === "Google Places" ||
    Boolean(lead.googlePlaceId);

  // Fetch Dashboard and Recent Leads
  const fetchDashboardData = async (signal) => {
    try {
      setDashboardLoading(true);
      setDashboardError("");

      const config = {
        ...getAuthConfig(),
        signal,
      };

      const [dashboardResponse, leadsResponse] =
        await Promise.all([
          backendApi.get(
            "/users/dashboard",
            config
          ),

          backendApi.get(
            "/leads",
            config
          ),
        ]);

      if (signal?.aborted) return;

      const dashboard =
        dashboardResponse.data?.dashboard || {};

      const leads = Array.isArray(
        leadsResponse.data?.leads
      )
        ? leadsResponse.data.leads
        : [];

      setDashboardData({
        totalLeads:
          dashboard.totalLeads ?? leads.length,

        hotLeads:
          dashboard.hotLeads ??
          leads.filter(
            (lead) => lead.status === "Hot Lead"
          ).length,
      });

      setRecentLeads(leads);

    } catch (error) {
      if (
        signal?.aborted ||
        error.code === "ERR_CANCELED"
      ) {
        return;
      }

      setDashboardError(
        error.response?.data?.message ||
          error.message ||
          "Unable to load dashboard data."
      );

    } finally {
      if (!signal?.aborted) {
        setDashboardLoading(false);
      }
    }
  };

  // Fetch Dashboard When User Changes
  useEffect(() => {
    const controller = new AbortController();

    if (isAuthenticated) {
      fetchDashboardData(controller.signal);

    } else {
      setDashboardLoading(false);

      setDashboardError("");

      setRecentLeads([]);

      setDashboardData({
        totalLeads: 0,
        hotLeads: 0,
      });

      setIsModalOpen(false);
    }

    return () => {
      controller.abort();
    };

  }, [user, isAuthenticated]);

  // Form Input Handler
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Save Manual Lead
  const handleAddLead = async (e) => {
    e.preventDefault();

    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/" } });
      return;
    }

    if (saving) return;

    const payload = {
      name: formData.name.trim(),

      country: formData.country.trim(),

      city: formData.city.trim(),

      niche: formData.niche.trim(),

      source: "Manual",

      status: "New Lead",
    };

    // Validate Required Fields
    if (
      !payload.name ||
      !payload.country ||
      !payload.city ||
      !payload.niche
    ) {
      setFormError(
        "Company name, country, city and niche are required."
      );

      return;
    }

    try {
      setSaving(true);
      setFormError("");

      const config = getAuthConfig();

      const response = await backendApi.post(
        "/leads",
        payload,
        config
      );

      if (
        response.data?.success === false ||
        !response.data?.lead
      ) {
        throw new Error(
          response.data?.message ||
            "Unable to save lead."
        );
      }

      const newLead = response.data.lead;

      setRecentLeads((previous) => [
        newLead,
        ...previous,
      ]);

      setDashboardData((previous) => ({
        ...previous,

        totalLeads: previous.totalLeads + 1,
      }));

      setFormData({
        ...initialFormData,
      });

      setIsModalOpen(false);

    } catch (error) {
      setFormError(
        error.response?.data?.message ||
          error.message ||
          "Unable to save lead."
      );

    } finally {
      setSaving(false);
    }
  };

  // Calculate Unique Countries
  const totalCountries = new Set(
    recentLeads
      .map((lead) =>
        String(lead.country || "")
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  ).size;

  // Calculate Qualified Leads
  const qualifiedLeads = recentLeads.filter(
    (lead) => lead.status === "Qualified"
  ).length;

  // Qualified Lead Rate
  const qualifiedRate =
    recentLeads.length > 0
      ? (
          (qualifiedLeads /
            recentLeads.length) *
          100
        ).toFixed(1)
      : "0";

  // Dashboard Statistics Cards
  const stats = [
    {
      title: "Total Leads",

      value: dashboardLoading
        ? "Loading..."
        : dashboardError
        ? "—"
        : dashboardData.totalLeads,
    },

    {
      title: "Hot Leads",

      value: dashboardLoading
        ? "Loading..."
        : dashboardError
        ? "—"
        : dashboardData.hotLeads,
    },

    {
      title: "Countries",

      value: dashboardLoading
        ? "Loading..."
        : dashboardError
        ? "—"
        : totalCountries,
    },

    {
      title: "Qualified Rate",

      value: dashboardLoading
        ? "Loading..."
        : dashboardError
        ? "—"
        : `${qualifiedRate}%`,
    },
  ];

  // Prepare Recent Leads for Display
  const tableData = recentLeads.map((lead) => ({
    ...lead,

    name: isGoogleLead(lead)
      ? "Saved Google Places Business"
      : lead.name || "Business Name Unavailable",

    source: isGoogleLead(lead)
      ? "Google Places"
      : lead.source || "Manual",

    status: lead.status || "New Lead",
  }));

  // Recent Leads Table Columns
  const columns = [
    {
      key: "name",
      label: "Company Name",
    },

    {
      key: "country",
      label: "Country",
    },

    {
      key: "city",
      label: "City",
    },

    {
      key: "niche",
      label: "Business Niche",
    },

    {
      key: "source",
      label: "Source",
    },

    {
      key: "status",
      label: "Status",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* Dashboard Heading */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#071B49] p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div>
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Dashboard
        </h1>

        <p className="mt-2 text-sm text-white/80">
          Manage your leads and discover new businesses.
        </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(isAuthenticated ? "/search" : "/login")}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#071B49] hover:bg-slate-100"
        >
          <Search size={18} />
          Find Businesses
          <ArrowUpRight size={16} />
        </button>

      </div>

      {/* Dashboard Error */}
      {isAuthenticated && dashboardError && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">

          <p>{dashboardError}</p>

          <button
            type="button"
            onClick={() => fetchDashboardData()}
            disabled={dashboardLoading || !user}
            className="mt-3 rounded-lg bg-[#071B49] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Try Again
          </button>

        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {stats.map((stat, index) => (
          <StatCard
            key={index}
            title={stat.title}
            value={isAuthenticated ? stat.value : "—"}
          />
        ))}

      </div>

      {/* Recent Leads */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="p-6 border-b border-gray-200 flex justify-between items-center flex-wrap gap-4">

          <div>
            <h2 className="text-xl font-bold text-[#071B49]">
              Recent Leads
            </h2>

            <p className="text-sm text-gray-600 mt-1">
              Your latest business leads.
            </p>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (!isAuthenticated) {
                navigate("/login", {
                  state: { from: "/" },
                });
                return;
              }

              setFormError("");
              setIsModalOpen(true);
            }}
            className="bg-[#071B49] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-900 transition duration-300 disabled:opacity-50"
          >
            + Add Lead
          </button>

        </div>

        {/* Google Places Information */}
        {isAuthenticated && recentLeads.some(isGoogleLead) && (
          <div className="border-b border-blue-100 bg-blue-50 px-6 py-3 text-sm text-[#071B49]">
            Google Places business details can be
            viewed using Load Business Details on
            the My Leads page.
          </div>
        )}

        {/* Database Leads */}
        {!isAuthenticated ? (
          <div className="text-center py-10 text-gray-500">
            <p>Please login to view your business leads.</p>

            <button
              type="button"
              onClick={() => navigate("/login", {
                state: { from: "/" },
              })}
              className="mt-4 rounded-lg bg-[#071B49] px-6 py-3 font-semibold text-white"
            >
              Login to Continue
            </button>
          </div>
        ) : dashboardLoading ? (
          <div className="text-center py-10 text-gray-500">
            Loading leads...
          </div>

        ) : dashboardError ? (
          <div className="text-center py-10 text-gray-500">
            Unable to load leads.
          </div>

        ) : tableData.length > 0 ? (
          <div className="overflow-x-auto">

            <ReusableTable
              columns={columns}
              data={tableData}
            />

          </div>

        ) : (
          <div className="text-center py-10 text-gray-500">
            No leads found. Click Add Lead to
            create your first lead.
          </div>
        )}

      </div>

      {/* Add Manual Lead Modal */}
      <ReusableModal
        isOpen={isAuthenticated && isModalOpen}
        onClose={() => {
          if (!saving) {
            setIsModalOpen(false);
            setFormError("");
          }
        }}
        title="Add New Lead"
      >

        <form
          onSubmit={handleAddLead}
          className="space-y-4"
        >

          {/* Manual Lead Information */}
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-[#071B49]">
            Add a business manually to your leads.
            To find Google Places businesses, use
            the Search Leads page.
          </div>

          {/* Company Name */}
          <div>
            <label
              htmlFor="lead-name"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              Company Name
            </label>

            <input
              id="lead-name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter company name"
              required
              disabled={saving}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49] disabled:opacity-50"
            />
          </div>

          {/* Country */}
          <div>
            <label
              htmlFor="lead-country"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              Country
            </label>

            <input
              id="lead-country"
              type="text"
              name="country"
              value={formData.country}
              onChange={handleChange}
              placeholder="Enter country"
              required
              disabled={saving}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49] disabled:opacity-50"
            />
          </div>

          {/* City */}
          <div>
            <label
              htmlFor="lead-city"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              City
            </label>

            <input
              id="lead-city"
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              placeholder="Enter city"
              required
              disabled={saving}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49] disabled:opacity-50"
            />
          </div>

          {/* Business Niche */}
          <div>
            <label
              htmlFor="lead-niche"
              className="block text-sm font-semibold text-gray-700 mb-2"
            >
              Business Niche
            </label>

            <input
              id="lead-niche"
              type="text"
              name="niche"
              value={formData.niche}
              onChange={handleChange}
              placeholder="e.g. Restaurant"
              required
              disabled={saving}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49] disabled:opacity-50"
            />
          </div>

          {/* Form Error */}
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-sm">
              {formError}
            </div>
          )}

          {/* Save Button */}
          <button
            type="submit"
            disabled={saving || !isAuthenticated}
            className="w-full bg-[#071B49] text-white py-3 rounded-lg font-semibold hover:bg-blue-900 transition disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Lead"}
          </button>

        </form>

      </ReusableModal>

    </div>
  );
}

export default Dashboard;
