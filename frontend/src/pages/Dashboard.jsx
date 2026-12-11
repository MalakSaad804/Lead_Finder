
import React, { useEffect, useState } from "react";
import StatCard from "../Components/StatCard";
import ReusableTable from "../Components/ReusableTable";
import ReusableModal from "../Components/ReusableModal";
import backendApi from "../api/backendApi";
import { useAuth } from "../context/AuthContext";

function Dashboard() {
  const { user } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [dashboardData, setDashboardData] = useState({
    totalLeads: 0,
    hotLeads: 0,
  });

  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [recentLeads, setRecentLeads] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    country: "",
    city: "",
    niche: "",
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Fetch Dashboard and Recent Leads
  const fetchDashboardData = async () => {
    const token = sessionStorage.getItem("leadFinderToken");

    if (!token) {
      setDashboardError(
        "Please login again. Authentication token not found."
      );
      setDashboardLoading(false);
      return;
    }

    const config = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };

    try {
      setDashboardLoading(true);
      setDashboardError("");

      const [dashboardResponse, leadsResponse] = await Promise.all([
        backendApi.get("/users/dashboard", config),
        backendApi.get("/leads", config),
      ]);

      setDashboardData({
        totalLeads: dashboardResponse.data.dashboard.totalLeads,
        hotLeads: dashboardResponse.data.dashboard.hotLeads,
      });

      setRecentLeads(leadsResponse.data.leads || []);
    } catch (error) {
      setDashboardError(
        error.response?.data?.message ||
        "Unable to load dashboard data."
      );
    } finally {
      setDashboardLoading(false);
    }
  };

  // Fetch again whenever authentication user changes
  useEffect(() => {
    if (user) {
      fetchDashboardData();
    } else {
      setDashboardLoading(false);
      setDashboardError(
        "Please login again. Authentication token not found."
      );
    }
  }, [user]);

  // Form Input Handler
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Save Lead to MongoDB
  const handleAddLead = async (e) => {
    e.preventDefault();

    const token = sessionStorage.getItem("leadFinderToken");

    if (!token) {
      setFormError(
        "Please login again. Authentication token not found."
      );
      return;
    }

    try {
      setSaving(true);
      setFormError("");

      const response = await backendApi.post(
        "/leads",
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setRecentLeads((previous) => [
        response.data.lead,
        ...previous,
      ]);

      setDashboardData((previous) => ({
        ...previous,
        totalLeads: previous.totalLeads + 1,
      }));

      setFormData({
        name: "",
        country: "",
        city: "",
        niche: "",
      });

      setIsModalOpen(false);
    } catch (error) {
      setFormError(
        error.response?.data?.message || "Unable to save lead."
      );
    } finally {
      setSaving(false);
    }
  };

  const stats = [
    {
      title: "Total Leads",
      value: dashboardLoading ? "Loading..." : dashboardData.totalLeads,
    },
    {
      title: "Hot Leads",
      value: dashboardLoading ? "Loading..." : dashboardData.hotLeads,
    },
    {
      title: "Countries",
      value: "45",
    },
    {
      title: "Conversion Rate",
      value: "75%",
    },
  ];

  // Table Columns
  const columns = [
    { key: "name", label: "Company Name" },
    { key: "country", label: "Country" },
    { key: "city", label: "City" },
    { key: "niche", label: "Business Niche" },
  ];

  return (
    <div className="space-y-8">

      {/* Dashboard Heading */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Dashboard
        </h1>

        <p className="mt-2 text-gray-600">
          Welcome to your Lead Finder dashboard.
        </p>
      </div>

      {/* Dashboard Error */}
      {dashboardError && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
          {dashboardError}
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <StatCard
            key={index}
            title={stat.title}
            value={stat.value}
          />
        ))}
      </div>

      {/* Recent Leads */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">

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
            onClick={() => {
              setFormError("");
              setIsModalOpen(true);
            }}
            className="bg-[#071B49] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-900 transition duration-300"
          >
            + Add Lead
          </button>

        </div>

        {/* Real Database Leads */}
        {recentLeads.length > 0 ? (
          <ReusableTable
            columns={columns}
            data={recentLeads}
          />
        ) : (
          <div className="text-center py-10 text-gray-500">
            {dashboardLoading
              ? "Loading leads..."
              : "No leads found. Click Add Lead to create your first lead."}
          </div>
        )}

      </div>

      {/* Add Lead Modal */}
      <ReusableModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!saving) {
            setIsModalOpen(false);
            setFormError("");
          }
        }}
        title="Add New Lead"
      >
        <form onSubmit={handleAddLead} className="space-y-4">

          {/* Company Name */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Company Name
            </label>

            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter company name"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
            />
          </div>

          {/* Country */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Country
            </label>

            <input
              type="text"
              name="country"
              value={formData.country}
              onChange={handleChange}
              placeholder="Enter country"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
            />
          </div>

          {/* City */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              City
            </label>

            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              placeholder="Enter city"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
            />
          </div>

          {/* Business Niche */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Business Niche
            </label>

            <input
              type="text"
              name="niche"
              value={formData.niche}
              onChange={handleChange}
              placeholder="e.g. Restaurant"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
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
            disabled={saving}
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
