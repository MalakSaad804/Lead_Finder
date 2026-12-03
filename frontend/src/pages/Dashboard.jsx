
import React, { useState } from "react";
import StatCard from "../Components/StatCard";
import ReusableTable from "../Components/ReusableTable";
import ReusableModal from "../Components/ReusableModal";

function Dashboard() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [recentLeads, setRecentLeads] = useState([
    {
      company: "Tech Solutions",
      email: "contact@techsolutions.com",
      country: "USA",
      status: "Hot Lead",
    },
    {
      company: "Global Marketing",
      email: "info@globalmarketing.com",
      country: "UK",
      status: "New Lead",
    },
    {
      company: "Digital Agency",
      email: "hello@digitalagency.com",
      country: "Pakistan",
      status: "Qualified",
    },
    {
      company: "Creative Studio",
      email: "contact@creativestudio.com",
      country: "Canada",
      status: "New Lead",
    },
  ]);

  const [formData, setFormData] = useState({
    company: "",
    email: "",
    country: "",
  });

  const stats = [
    { title: "Total Leads", value: "1,250" },
    { title: "Hot Leads", value: "320" },
    { title: "Countries", value: "45" },
    { title: "Conversion Rate", value: "75%" },
  ];

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAddLead = (e) => {
    e.preventDefault();

    const newLead = {
      ...formData,
      status: "New Lead",
    };

    setRecentLeads([newLead, ...recentLeads]);

    setFormData({
      company: "",
      email: "",
      country: "",
    });

    setIsModalOpen(false);
  };

  const columns = [
    { key: "company", label: "Company" },
    { key: "email", label: "Email" },
    { key: "country", label: "Country" },
    {
      key: "status",
      label: "Status",
      render: (lead) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold ${
            lead.status === "Hot Lead"
              ? "bg-red-100 text-red-700"
              : lead.status === "Qualified"
              ? "bg-green-100 text-green-700"
              : "bg-blue-100 text-[#071B49]"
          }`}
        >
          {lead.status}
        </span>
      ),
    },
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

          {/* Add Lead Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-[#071B49] text-white px-5 py-2.5 rounded-lg font-semibold hover:bg-blue-900 transition duration-300"
          >
            + Add Lead
          </button>

        </div>

        {/* Reusable Table */}
        <ReusableTable
          columns={columns}
          data={recentLeads}
        />

      </div>

      {/* Reusable Modal */}
      <ReusableModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New Lead"
      >
        <form onSubmit={handleAddLead} className="space-y-4">

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Company Name
            </label>

            <input
              type="text"
              name="company"
              value={formData.company}
              onChange={handleChange}
              placeholder="Enter company name"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Email
            </label>

            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter email address"
              required
              className="w-full border border-gray-300 rounded-lg px-4 py-3 outline-none focus:border-[#071B49]"
            />
          </div>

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

          <button
            type="submit"
            className="w-full bg-[#071B49] text-white py-3 rounded-lg font-semibold hover:bg-blue-900 transition"
          >
            Save Lead
          </button>

        </form>
      </ReusableModal>

    </div>
  );
}

export default Dashboard;
