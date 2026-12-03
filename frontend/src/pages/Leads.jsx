
import { useState } from "react";

function Leads() {
  const [leads, setLeads] = useState([
    {
      id: 1,
      name: "ABC Restaurant",
      city: "Islamabad",
      niche: "Restaurant",
    },
    {
      id: 2,
      name: "Tech Solutions",
      city: "Lahore",
      niche: "Software House",
    },
    {
      id: 3,
      name: "City Hospital",
      city: "Delhi",
      niche: "Hospital",
    },
    {
      id: 4,
      name: "Dream Properties",
      city: "New York",
      niche: "Real Estate",
    },
    {
      id: 5,
      name: "Food Corner",
      city: "Karachi",
      niche: "Restaurant",
    },
    {
      id: 6,
      name: "Digital Agency",
      city: "London",
      niche: "Software House",
    },
    {
      id: 7,
      name: "Style Clothing",
      city: "Peshawar",
      niche: "Clothing Store",
    },
    {
      id: 8,
      name: "Health Care Center",
      city: "Islamabad",
      niche: "Hospital",
    },
    {
      id: 9,
      name: "Property Experts",
      city: "Lahore",
      niche: "Real Estate",
    },
    {
      id: 10,
      name: "Royal Restaurant",
      city: "Karachi",
      niche: "Restaurant",
    },
    {
      id: 11,
      name: "Web Developers",
      city: "Islamabad",
      niche: "Software House",
    },
    {
      id: 12,
      name: "Fashion House",
      city: "Delhi",
      niche: "Clothing Store",
    },
  ]);

  // Pagination States
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  // Pagination Calculations
  const totalPages = Math.ceil(leads.length / itemsPerPage);

  const startIndex = (currentPage - 1) * itemsPerPage;

  const currentLeads = leads.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  // Change Items Per Page
  const handleItemsPerPage = (value) => {
    setItemsPerPage(Number(value));
    setCurrentPage(1);
  };

  // Delete Lead
  const handleRemoveLead = (id) => {
    const updatedLeads = leads.filter((lead) => lead.id !== id);

    setLeads(updatedLeads);

    const updatedTotalPages = Math.ceil(
      updatedLeads.length / itemsPerPage
    );

    if (currentPage > updatedTotalPages) {
      setCurrentPage(Math.max(1, updatedTotalPages));
    }
  };

  return (
    <div className="space-y-8">

      {/* Page Heading */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          My Leads
        </h1>

        <p className="mt-2 text-gray-600">
          Manage your saved business leads.
        </p>
      </div>

      {/* Leads Information */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-100 bg-white p-5 shadow-sm">

        <div>
          <h2 className="text-lg font-bold text-[#071B49]">
            Total Leads: {leads.length}
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Showing {leads.length === 0 ? 0 : startIndex + 1} -{" "}
            {Math.min(startIndex + itemsPerPage, leads.length)} of{" "}
            {leads.length} leads
          </p>
        </div>

        {/* Items Per Page */}
        <div className="flex items-center gap-3">
          <label
            htmlFor="itemsPerPage"
            className="text-sm font-semibold text-[#071B49]"
          >
            Leads per page:
          </label>

          <select
            id="itemsPerPage"
            value={itemsPerPage}
            onChange={(e) => handleItemsPerPage(e.target.value)}
            className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-[#071B49] outline-none focus:border-[#071B49]"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
          </select>
        </div>

      </div>

      {/* Leads Cards */}
      {leads.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {currentLeads.map((lead) => (
            <div
              key={lead.id}
              className="rounded-xl border border-gray-200 border-t-4 border-t-[#071B49] bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >

              {/* Lead Name */}
              <h2 className="text-xl font-bold text-[#071B49]">
                {lead.name}
              </h2>

              {/* Lead Details */}
              <div className="mt-4 space-y-3">

                <p className="text-sm text-gray-700">
                  <span className="font-semibold text-gray-900">
                    City:
                  </span>{" "}
                  {lead.city}
                </p>

                <p className="text-sm text-gray-700">
                  <span className="font-semibold text-gray-900">
                    Niche:
                  </span>{" "}
                  {lead.niche}
                </p>

              </div>

              {/* Remove Button */}
              <button
                type="button"
                onClick={() => handleRemoveLead(lead.id)}
                className="mt-6 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-all duration-300 hover:bg-red-700 hover:shadow-md"
              >
                Remove Lead
              </button>

            </div>
          ))}

        </div>
      ) : (
        <div className="rounded-xl border border-blue-100 bg-white p-10 text-center">
          <h2 className="text-xl font-bold text-[#071B49]">
            No Leads Available
          </h2>

          <p className="mt-2 text-gray-500">
            You have no saved leads right now.
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2">

          {/* Previous Button */}
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(currentPage - 1)}
            className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-[#071B49] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          {/* Page Numbers */}
          {Array.from({ length: totalPages }, (_, index) => index + 1).map(
            (page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`h-10 w-10 rounded-lg text-sm font-semibold transition ${
                  currentPage === page
                    ? "bg-[#071B49] text-white"
                    : "border border-blue-200 bg-white text-[#071B49] hover:bg-blue-50"
                }`}
              >
                {page}
              </button>
            )
          )}

          {/* Next Button */}
          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(currentPage + 1)}
            className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-[#071B49] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>

        </div>
      )}

    </div>
  );
}

export default Leads;
