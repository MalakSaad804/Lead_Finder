
import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import backendApi from "../api/axios";

function Leads() {
  const [leads, setLeads] = useState([]);
  const [csvExportedIds, setCsvExportedIds] = useState([]);
  const [xlsxExportedIds, setXlsxExportedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  // Fetch Leads and Separate Export History
  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      if (!token) {
        throw new Error("Please login again.");
      }

      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      const [leadsResponse, exportedResponse] = await Promise.all([
        backendApi.get("/leads", config),
        backendApi.get("/export-history/exported-leads", config),
      ]);

      setLeads(leadsResponse.data.leads || []);

      setCsvExportedIds(
        exportedResponse.data.csvExportedLeadIds || []
      );

      setXlsxExportedIds(
        exportedResponse.data.xlsxExportedLeadIds || []
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load leads."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  // Leads Not Yet Exported in Each Format
  const newCsvLeads = leads.filter(
    (lead) => !csvExportedIds.includes(lead._id)
  );

  const newXlsxLeads = leads.filter(
    (lead) => !xlsxExportedIds.includes(lead._id)
  );

  // Prepare Export Data
  const getExportData = (selectedLeads) => {
    return selectedLeads.map((lead) => ({
      Name: lead.name || "",
      Country: lead.country || "",
      City: lead.city || "",
      Niche: lead.niche || "",
      Status: lead.status || "New Lead",
    }));
  };

  // Download Blob
  const downloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Export Leads by Format
  const handleExport = async (fileType) => {
    try {
      setError("");
      setExportMessage("");

      const selectedLeads =
        fileType === "CSV" ? newCsvLeads : newXlsxLeads;

      if (selectedLeads.length === 0) {
        setExportMessage(
          `All leads have already been exported as ${fileType}!`
        );
        return;
      }

      setExporting(true);

      const token = sessionStorage.getItem("leadFinderToken");

      if (!token) {
        throw new Error("Please login again.");
      }

      const exportData = getExportData(selectedLeads);

      const fileName =
        fileType === "CSV"
          ? "Lead_Finder_Leads.csv"
          : "Lead_Finder_Leads.xlsx";

      let blob;

      if (fileType === "CSV") {
        const headers = Object.keys(exportData[0]);

        const csvRows = [
          headers,
          ...exportData.map((item) => Object.values(item)),
        ];

        const csvContent = csvRows
          .map((row) =>
            row
              .map((value) =>
                `"${String(value).replace(/"/g, '""')}"`
              )
              .join(",")
          )
          .join("\r\n");

        blob = new Blob(
          ["\uFEFF" + csvContent],
          { type: "text/csv;charset=utf-8;" }
        );
      } else {
        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
          workbook,
          worksheet,
          "My Leads"
        );

        const excelBuffer = XLSX.write(workbook, {
          bookType: "xlsx",
          type: "array",
        });

        blob = new Blob(
          [excelBuffer],
          {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }
        );
      }

      const leadIds = selectedLeads.map((lead) => lead._id);

      // Save Export History
      await backendApi.post(
        "/export-history",
        {
          fileName,
          fileType,
          totalLeads: leadIds.length,
          leadIds,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Download File
      downloadBlob(blob, fileName);

      // Update Only Selected Format
      if (fileType === "CSV") {
        setCsvExportedIds((previousIds) => [
          ...new Set([...previousIds, ...leadIds]),
        ]);
      } else {
        setXlsxExportedIds((previousIds) => [
          ...new Set([...previousIds, ...leadIds]),
        ]);
      }

      setExportMessage(
        `Successfully exported ${leadIds.length} leads as ${fileType}!`
      );
    } catch (err) {
      console.error("Export Error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to export leads."
      );
    } finally {
      setExporting(false);
    }
  };

  // Update Lead Status
  const handleStatusChange = async (id, status) => {
    try {
      setUpdatingId(id);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      const response = await backendApi.put(
        `/leads/${id}`,
        { status },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const updatedLead = response.data.lead;

      setLeads((previousLeads) =>
        previousLeads.map((lead) =>
          lead._id === id ? updatedLead : lead
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update lead status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Delete Lead
  const handleRemoveLead = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this lead?"
    );

    if (!confirmed) return;

    try {
      const token = sessionStorage.getItem("leadFinderToken");

      await backendApi.delete(`/leads/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const updatedLeads = leads.filter(
        (lead) => lead._id !== id
      );

      setLeads(updatedLeads);

      const updatedTotalPages = Math.ceil(
        updatedLeads.length / itemsPerPage
      );

      if (currentPage > updatedTotalPages) {
        setCurrentPage(Math.max(1, updatedTotalPages));
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete lead."
      );
    }
  };

  // Pagination
  const totalPages = Math.ceil(leads.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;

  const currentLeads = leads.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const handleItemsPerPage = (value) => {
    setItemsPerPage(Number(value));
    setCurrentPage(1);
  };

  return (
    <div className="space-y-8">

      {/* Heading */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          My Leads
        </h1>

        <p className="mt-2 text-gray-600">
          Manage and download your saved business leads.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Success Message */}
      {exportMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {exportMessage}
        </div>
      )}

      {/* Export Management */}
      <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>
            <h2 className="text-lg font-bold text-[#071B49]">
              Total Leads: {leads.length}
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Showing {leads.length === 0 ? 0 : startIndex + 1} -{" "}
              {Math.min(startIndex + itemsPerPage, leads.length)} of{" "}
              {leads.length} leads
            </p>

            <p className="mt-2 text-sm font-semibold text-green-700">
              CSV Exported: {csvExportedIds.filter((id) =>
                leads.some((lead) => lead._id === id)
              ).length}
            </p>

            <p className="text-sm font-semibold text-[#071B49]">
              XLSX Exported: {xlsxExportedIds.filter((id) =>
                leads.some((lead) => lead._id === id)
              ).length}
            </p>

            <p className="mt-1 text-sm font-semibold text-orange-600">
              CSV Not Exported: {newCsvLeads.length}
            </p>

            <p className="text-sm font-semibold text-orange-600">
              XLSX Not Exported: {newXlsxLeads.length}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
              className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-[#071B49]"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
            </select>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="mt-5 flex flex-wrap gap-3 border-t border-gray-100 pt-5">

          <button
            type="button"
            onClick={() => handleExport("CSV")}
            disabled={loading || exporting || newCsvLeads.length === 0}
            className="rounded-lg bg-green-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting ? "Exporting..." : "â†“ Download New CSV"}
          </button>

          <button
            type="button"
            onClick={() => handleExport("XLSX")}
            disabled={loading || exporting || newXlsxLeads.length === 0}
            className="rounded-lg bg-[#071B49] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#123B7A] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting ? "Exporting..." : "â†“ Download New XLSX"}
          </button>

        </div>

        <p className="mt-3 text-xs text-gray-500">
          CSV and XLSX exports are tracked separately. Each format can download the same leads once.
        </p>

      </div>

      {/* Loading and Leads */}
      {loading ? (
        <div className="rounded-xl bg-white p-10 text-center text-gray-600">
          Loading leads...
        </div>
      ) : leads.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {currentLeads.map((lead) => {
            const isCsvExported = csvExportedIds.includes(lead._id);
            const isXlsxExported = xlsxExportedIds.includes(lead._id);

            return (
              <div
                key={lead._id}
                className="rounded-xl border border-gray-200 border-t-4 border-t-[#071B49] bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
              >

                <h2 className="text-xl font-bold text-[#071B49]">
                  {lead.name}
                </h2>

                <div className="mt-3 flex flex-wrap gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isCsvExported
                      ? "bg-green-100 text-green-700"
                      : "bg-orange-100 text-orange-700"
                  }`}>
                    CSV: {isCsvExported ? "Exported" : "Not Exported"}
                  </span>

                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isXlsxExported
                      ? "bg-blue-100 text-[#071B49]"
                      : "bg-orange-100 text-orange-700"
                  }`}>
                    XLSX: {isXlsxExported ? "Exported" : "Not Exported"}
                  </span>
                </div>

                <div className="mt-4 space-y-3">

                  <p className="text-sm text-gray-700">
                    <strong>Country:</strong> {lead.country}
                  </p>

                  <p className="text-sm text-gray-700">
                    <strong>City:</strong> {lead.city}
                  </p>

                  <p className="text-sm text-gray-700">
                    <strong>Niche:</strong> {lead.niche}
                  </p>

                  <div>
                    <label
                      htmlFor={`status-${lead._id}`}
                      className="mb-2 block text-sm font-semibold text-gray-900"
                    >
                      Lead Status
                    </label>

                    <select
                      id={`status-${lead._id}`}
                      value={lead.status || "New Lead"}
                      disabled={updatingId === lead._id}
                      onChange={(e) =>
                        handleStatusChange(lead._id, e.target.value)
                      }
                      className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-[#071B49] outline-none focus:border-[#071B49] disabled:opacity-50"
                    >
                      <option value="New Lead">New Lead</option>
                      <option value="Hot Lead">Hot Lead</option>
                      <option value="Qualified">Qualified</option>
                    </select>

                    {updatingId === lead._id && (
                      <p className="mt-1 text-xs text-gray-500">
                        Updating status...
                      </p>
                    )}
                  </div>

                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveLead(lead._id)}
                  className="mt-6 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Remove Lead
                </button>

              </div>
            );
          })}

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
      {!loading && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2">

          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(currentPage - 1)}
            className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-[#071B49] disabled:opacity-40"
          >
            Previous
          </button>

          {Array.from(
            { length: totalPages },
            (_, index) => index + 1
          ).map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={`h-10 w-10 rounded-lg text-sm font-semibold ${
                currentPage === page
                  ? "bg-[#071B49] text-white"
                  : "border border-blue-200 bg-white text-[#071B49]"
              }`}
            >
              {page}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(currentPage + 1)}
            className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-[#071B49] disabled:opacity-40"
          >
            Next
          </button>

        </div>
      )}

    </div>
  );
}

export default Leads;

