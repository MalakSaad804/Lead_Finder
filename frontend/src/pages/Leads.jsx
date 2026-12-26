import { Link } from "react-router-dom";
import { Search, Download, Trash2, MapPin, FolderOpen, ExternalLink } from "lucide-react";
import StatCard from "../Components/StatCard";
import { getBusinessFields } from "../Components/DashboardResults";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import backendApi from "../api/backendApi";

function Leads() {
  const [leads, setLeads] = useState([]);

  const [csvExportedIds, setCsvExportedIds] = useState([]);
  const [xlsxExportedIds, setXlsxExportedIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Google Places Details
  const [placeDetails, setPlaceDetails] = useState({});
  const [detailsLoadingId, setDetailsLoadingId] = useState(null);
  const [detailsErrors, setDetailsErrors] = useState({});

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  // Authentication Configuration
  const getAuthConfig = () => {
    const token = sessionStorage.getItem("leadFinderToken");

    if (!token) {
      throw new Error("Please login again.");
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

  // Fetch Leads and Export History
  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError("");

      const config = getAuthConfig();

      const [leadsResponse, exportedResponse] =
        await Promise.all([
          backendApi.get("/leads", config),

          backendApi.get(
            "/export-history/exported-leads",
            config
          ),
        ]);

      setLeads(leadsResponse.data.leads || []);

      setCsvExportedIds(
        exportedResponse.data.csvExportedLeadIds || []
      );

      setXlsxExportedIds(
        exportedResponse.data.xlsxExportedLeadIds || []
      );

      setPlaceDetails({});
      setDetailsErrors({});
      setCurrentPage(1);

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

  // Fetch Google Place Details on Demand
  const handleLoadDetails = async (lead) => {
    if (
      !lead.googlePlaceId ||
      detailsLoadingId
    ) {
      return;
    }

    try {
      setDetailsLoadingId(lead._id);

      setDetailsErrors((previous) => ({
        ...previous,
        [lead._id]: "",
      }));

      const config = getAuthConfig();

      const response = await backendApi.get(
        `/google-places/details/${encodeURIComponent(
          lead.googlePlaceId
        )}`,
        config
      );

      if (
        response.data.success === false ||
        !response.data.data
      ) {
        throw new Error(
          response.data.message ||
            "Unable to load business details."
        );
      }

      // Display details in memory only
      setPlaceDetails((previous) => ({
        ...previous,
        [lead._id]: response.data.data,
      }));

    } catch (err) {
      setDetailsErrors((previous) => ({
        ...previous,

        [lead._id]:
          err.response?.data?.message ||
          err.message ||
          "Unable to load business details.",
      }));

    } finally {
      setDetailsLoadingId(null);
    }
  };

  // Hide Google Place Details
  const handleHideDetails = (id) => {
    setPlaceDetails((previous) => {
      const updated = { ...previous };

      delete updated[id];

      return updated;
    });
  };

  // Manual Leads Eligible for Export
  const exportableLeads = leads.filter(
    (lead) => !isGoogleLead(lead)
  );

  const googleLeads = leads.filter(
    (lead) => isGoogleLead(lead)
  );

  // Separate CSV and XLSX Export Tracking
  const newCsvLeads = exportableLeads.filter(
    (lead) => !csvExportedIds.includes(lead._id)
  );

  const newXlsxLeads = exportableLeads.filter(
    (lead) => !xlsxExportedIds.includes(lead._id)
  );

  const csvExportedCount = exportableLeads.filter(
    (lead) => csvExportedIds.includes(lead._id)
  ).length;

  const xlsxExportedCount = exportableLeads.filter(
    (lead) => xlsxExportedIds.includes(lead._id)
  ).length;

  // Prevent CSV Formula Injection
  const safeExportValue = (value) => {
    const text = String(value ?? "");

    if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
      return "'" + text;
    }

    return text;
  };

  // Prepare Manual Lead Export Data
  const getExportData = (selectedLeads) => {
    return selectedLeads
      .filter((lead) => !isGoogleLead(lead))
      .map((lead) => {
        const fields = getBusinessFields(lead);
        return {
        Name: safeExportValue(lead.name),
        Country: safeExportValue(lead.country),
        City: safeExportValue(lead.city),
        Niche: safeExportValue(lead.niche),
        Address: safeExportValue(fields.addresses.join("; ")),
        Email: safeExportValue(fields.emails.join("; ")),
        Phone: safeExportValue(fields.phones.join("; ")),
        Website: safeExportValue(lead.website),
        WhatsApp: safeExportValue(fields.whatsapp),
        WhatsAppNumber: safeExportValue(fields.whatsappNumbers.join("; ")),
        WhatsAppLink: safeExportValue(fields.whatsappNumbers.map(n=>"https://wa.me/"+n.slice(1)).join("; ")),
        Chatbot: safeExportValue(fields.chatbot),
        Status: safeExportValue(
          lead.status || "New Lead"
        ),
      };
      });
  };

  // Download File
  const downloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  // Export Manual Leads
  const handleExport = async (fileType) => {
    if (exporting) return;

    try {
      setError("");
      setExportMessage("");

      const selectedLeads =
        fileType === "CSV"
          ? newCsvLeads
          : newXlsxLeads;

      if (selectedLeads.length === 0) {
        setExportMessage(
          `No new manual leads available for ${fileType} export.`
        );

        return;
      }

      setExporting(true);

      const config = getAuthConfig();

      const exportData = getExportData(selectedLeads);

      const fileName =
        fileType === "CSV"
          ? "Lead_Finder_Leads.csv"
          : "Lead_Finder_Leads.xlsx";

      let blob;

      // CSV Export
      if (fileType === "CSV") {
        const headers = Object.keys(exportData[0]);

        const csvRows = [
          headers,

          ...exportData.map((item) =>
            Object.values(item)
          ),
        ];

        const csvContent = csvRows
          .map((row) =>
            row
              .map(
                (value) =>
                  `"${String(value).replace(/"/g, '""')}"`
              )
              .join(",")
          )
          .join("\r\n");

        blob = new Blob(
          ["\uFEFF" + csvContent],
          {
            type: "text/csv;charset=utf-8;",
          }
        );

      } else {
        // XLSX Export
        const worksheet =
          XLSX.utils.json_to_sheet(exportData);

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
          workbook,
          worksheet,
          "My Leads"
        );

        const excelBuffer = XLSX.write(
          workbook,
          {
            bookType: "xlsx",
            type: "array",
          }
        );

        blob = new Blob(
          [excelBuffer],
          {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }
        );
      }

      const leadIds = selectedLeads.map(
        (lead) => lead._id
      );

      // Save Export History
      await backendApi.post(
        "/export-history",
        {
          fileName,
          fileType,
          totalLeads: leadIds.length,
          leadIds,
        },
        config
      );

      // Download File
      downloadBlob(blob, fileName);

      // Update Export Tracking
      if (fileType === "CSV") {
        setCsvExportedIds((previousIds) => [
          ...new Set([
            ...previousIds,
            ...leadIds,
          ]),
        ]);

      } else {
        setXlsxExportedIds((previousIds) => [
          ...new Set([
            ...previousIds,
            ...leadIds,
          ]),
        ]);
      }

      setExportMessage(
        `Successfully exported ${leadIds.length} manual leads as ${fileType}!`
      );

    } catch (err) {
      console.error(
        "Export Error:",
        err.message
      );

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
    if (updatingId || deletingId) return;

    try {
      setUpdatingId(id);
      setError("");

      const config = getAuthConfig();

      const response = await backendApi.put(
        `/leads/${id}`,
        { status },
        config
      );

      const updatedLead = response.data.lead;

      setLeads((previousLeads) =>
        previousLeads.map((lead) =>
          lead._id === id
            ? {
                ...lead,
                ...updatedLead,
              }
            : lead
        )
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to update lead status."
      );

    } finally {
      setUpdatingId(null);
    }
  };

  // Delete Lead
  const handleRemoveLead = async (id) => {
    if (
      deletingId ||
      updatingId ||
      exporting ||
      detailsLoadingId
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this lead?"
    );

    if (!confirmed) return;

    try {
      setDeletingId(id);
      setError("");

      const config = getAuthConfig();

      await backendApi.delete(
        `/leads/${id}`,
        config
      );

      const updatedLeads = leads.filter(
        (lead) => lead._id !== id
      );

      setLeads(updatedLeads);

      handleHideDetails(id);

      setDetailsErrors((previous) => {
        const updated = { ...previous };

        delete updated[id];

        return updated;
      });

      const updatedTotalPages = Math.ceil(
        updatedLeads.length / itemsPerPage
      );

      if (currentPage > updatedTotalPages) {
        setCurrentPage(
          Math.max(1, updatedTotalPages)
        );
      }

    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete lead."
      );

    } finally {
      setDeletingId(null);
    }
  };

  // Validate External Links
  const getSafeLink = (value) => {
    if (!value) return "";

    try {
      const url = new URL(value);

      if (
        ["http:", "https:"].includes(
          url.protocol
        ) &&
        !url.username &&
        !url.password
      ) {
        return url.href;
      }

    } catch {
      return "";
    }

    return "";
  };

  // Generate Google Maps Link
  const getGoogleMapsLink = (lead, details) => {
    if (details?.mapLink) {
      try {
        const url = new URL(details.mapLink);

        if (
          url.protocol === "https:" &&
          [
            "www.google.com",
            "google.com",
            "maps.google.com",
            "maps.app.goo.gl",
          ].includes(url.hostname)
        ) {
          return url.href;
        }

      } catch {
        // Use Google Place ID below
      }
    }

    if (lead.googlePlaceId) {
      const query = encodeURIComponent(
        details?.name ||
          `${lead.niche} in ${lead.city}`
      );

      const placeId = encodeURIComponent(
        lead.googlePlaceId
      );

      return `https://www.google.com/maps/search/?api=1&query=${query}&query_place_id=${placeId}`;
    }

    return getSafeLink(lead.mapLink);
  };

  // Pagination
  const totalPages = Math.ceil(
    leads.length / itemsPerPage
  );

  const startIndex =
    (currentPage - 1) * itemsPerPage;

  const currentLeads = leads.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const handleItemsPerPage = (value) => {
    setItemsPerPage(Number(value));
    setCurrentPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">



      <div className="flex flex-col justify-between gap-4 py-2 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#071B49] sm:text-3xl">
            My Leads
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage, qualify and export your saved businesses.
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#071B49] px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          <Search size={18} />
          Find Businesses
        </Link>

      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Leads"
          value={loading || error ? "-" : leads.length}
        />

        <StatCard
          title="Google Places Leads"
          value={loading || error ? "-" : googleLeads.length}
        />

        <StatCard
          title="CSV Exported"
          value={loading || error ? "-" : csvExportedCount}
        />

        <StatCard
          title="XLSX Exported"
          value={loading || error ? "-" : xlsxExportedCount}
        />

      </div>

      {/* Error Message */}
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <h2 className="text-lg font-bold text-[#071B49]">
              Export & Manage
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Showing{" "}
              {leads.length === 0
                ? 0
                : startIndex + 1}
              {" - "}
              {Math.min(
                startIndex + itemsPerPage,
                leads.length
              )}
              {" of "}
              {leads.length} leads
            </p>



            <p className="mt-3 text-sm text-slate-600">
              Eligible non-Google leads: {exportableLeads.length}
            </p>

            <div className="mt-2 flex flex-wrap gap-2">

              <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-[#071B49]">
                New CSV: {newCsvLeads.length}
              </span>

              <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-[#071B49]">
                New XLSX: {newXlsxLeads.length}
              </span>

            </div>
          </div>

          {/* Leads Per Page */}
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
              onChange={(e) =>
                handleItemsPerPage(e.target.value)
              }
              className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-[#071B49]"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>

          </div>

        </div>

        {/* Export Buttons */}
        <div className="mt-5 flex flex-wrap gap-3 border-t border-gray-100 pt-5">

          <button
            type="button"
            onClick={() => handleExport("CSV")}
            disabled={
              loading ||
              exporting ||
              !!deletingId ||
              !!updatingId ||
              newCsvLeads.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#071B49] bg-white px-5 py-3 text-sm font-semibold text-[#071B49] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={17} />
            {exporting
              ? "Exporting..."
              : "Download New CSV"}
          </button>

          <button
            type="button"
            onClick={() => handleExport("XLSX")}
            disabled={
              loading ||
              exporting ||
              !!deletingId ||
              !!updatingId ||
              newXlsxLeads.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#071B49] px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={17} />
            {exporting
              ? "Exporting..."
              : "Download New XLSX"}
          </button>

        </div>

        <p className="mt-3 text-xs text-gray-500">
          CSV and XLSX exports are tracked separately.
          Only eligible non-Google leads can be exported.
        </p>

        {googleLeads.length > 0 && (
          <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-[#071B49]">
            Google Places business details are retrieved
            when requested and are not included in CSV
            or XLSX exports.
          </div>
        )}

      </div>

      {/* Loading State */}
      {loading ? (
        <div className="rounded-xl bg-white p-10 text-center text-gray-600">
          Loading leads...
        </div>

      ) : leads.length > 0 ? (

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">

          {currentLeads.map((lead) => {
            const googleLead = isGoogleLead(lead);

            const details =
              placeDetails[lead._id];

            const detailsError =
              detailsErrors[lead._id];

            const displayData =
              googleLead
                ? details || {}
                : lead;

            const isCsvExported =
              csvExportedIds.includes(lead._id);

            const isXlsxExported =
              xlsxExportedIds.includes(lead._id);

            const mapLink =
              getGoogleMapsLink(
                lead,
                details
              );

            const websiteLink =
              getSafeLink(
                displayData.website
              );

            return (
              <div
                key={lead._id}
                className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#071B49]/30 hover:shadow-md sm:p-6"
              >

                {/* Lead Name */}
                <h2 className="break-words text-xl font-semibold tracking-tight text-[#071B49]">
                  {displayData.name ||
                    (googleLead
                      ? "Saved Google Places Business"
                      : "Business Name Unavailable")}
                </h2>

                {/* Source Badge */}
                <div className="mt-3 flex flex-wrap gap-2">

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      googleLead
                        ? "bg-blue-100 text-blue-700"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {googleLead
                      ? "Google Places"
                      : lead.source || "Manual Lead"}
                  </span>

                  {!googleLead && (
                    <>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          isCsvExported
                            ? "bg-green-100 text-green-700"
                            : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        CSV:{" "}
                        {isCsvExported
                          ? "Exported"
                          : "Not Exported"}
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          isXlsxExported
                            ? "bg-blue-100 text-[#071B49]"
                            : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        XLSX:{" "}
                        {isXlsxExported
                          ? "Exported"
                          : "Not Exported"}
                      </span>
                    </>
                  )}

                </div>

                {/* Business Information */}
                <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">

                  <p className="text-sm text-gray-700">
                    <strong>Country:</strong>{" "}
                    {lead.country}
                  </p>

                  <p className="text-sm text-gray-700">
                    <strong>City:</strong>{" "}
                    {lead.city}
                  </p>

                  <p className="text-sm text-gray-700">
                    <strong>Niche:</strong>{" "}
                    {lead.niche}
                  </p>

                  {displayData.address && (
                    <p className="text-sm text-gray-700">
                      <strong>Address:</strong>{" "}
                      {displayData.address}
                    </p>
                  )}

                  {displayData.phone && (
                    <p className="text-sm text-gray-700">
                      <strong>Phone:</strong>{" "}
                      {displayData.phone}
                    </p>
                  )}

                  {websiteLink && (
                    <p className="text-sm text-gray-700">

                      <strong>Website:</strong>{" "}

                      <a
                        href={websiteLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all font-medium text-[#071B49] underline underline-offset-4"
                      >
                        {displayData.website}
                      </a>

                    </p>
                  )}

                  {displayData.rating != null && (
                    <p className="text-sm text-gray-700">
                      <strong>Rating:</strong>{" "}

                      <span className="font-semibold text-amber-600">
                        ★ {displayData.rating} / 5
                      </span>
                    </p>
                  )}

                  {displayData.userRatingCount != null && (
                    <p className="text-sm text-gray-700">
                      <strong>Total Reviews:</strong>{" "}
                      {displayData.userRatingCount}
                    </p>
                  )}

                  {displayData.businessStatus && (
                    <p className="text-sm text-gray-700">
                      <strong>Business Status:</strong>{" "}
                      {displayData.businessStatus.replace(
                        /_/g,
                        " "
                      )}
                    </p>
                  )}

                  {/* Google Maps Attribution */}
                  {googleLead && details && (
                    <p
                      translate="no"
                      className="text-sm font-medium text-gray-700"
                    >
                      Google Maps
                    </p>
                  )}

                  {/* Google Place Details */}
                  {googleLead && (
                    <div className="border-t border-gray-100 pt-4">

                      {details ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleHideDetails(lead._id)
                          }
                          className="rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold text-[#071B49] hover:bg-blue-50"
                        >
                          Hide Business Details
                        </button>

                      ) : (
                        <button
                          type="button"
                          disabled={
                            !!detailsLoadingId ||
                            !!deletingId
                          }
                          onClick={() =>
                            handleLoadDetails(lead)
                          }
                          className="rounded-lg bg-[#071B49] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#123B7A] disabled:opacity-50"
                        >
                          {detailsLoadingId === lead._id
                            ? "Loading Details..."
                            : "Load Business Details"}
                        </button>
                      )}

                      {detailsError && (
                        <p className="mt-2 text-sm text-red-600">
                          {detailsError}
                        </p>
                      )}

                    </div>
                  )}

                  {/* View Map */}
                  {mapLink && (
                    <div className="border-t border-gray-100 pt-4">

                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-[#071B49] px-4 py-2 text-sm font-semibold text-[#071B49] hover:bg-slate-50"
                      >
                        <MapPin size={16} />
                        {googleLead
                          ? "View Google Maps"
                          : "View Map"}
                        <ExternalLink size={14} />
                      </a>

                    </div>
                  )}

                  {/* Lead Status */}
                  <div className="border-t border-gray-100 pt-4">

                    <label
                      htmlFor={`status-${lead._id}`}
                      className="mb-2 block text-sm font-semibold text-gray-900"
                    >
                      Lead Status
                    </label>

                    <select
                      id={`status-${lead._id}`}
                      value={
                        lead.status || "New Lead"
                      }
                      disabled={
                        !!updatingId ||
                        !!deletingId
                      }
                      onChange={(e) =>
                        handleStatusChange(
                          lead._id,
                          e.target.value
                        )
                      }
                      className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-[#071B49] outline-none focus:border-[#071B49] disabled:opacity-50"
                    >
                      <option value="New Lead">
                        New Lead
                      </option>

                      <option value="Hot Lead">
                        Hot Lead
                      </option>

                      <option value="Qualified">
                        Qualified
                      </option>

                    </select>

                    {updatingId === lead._id && (
                      <p className="mt-1 text-xs text-gray-500">
                        Updating status...
                      </p>
                    )}

                  </div>

                </div>

                {/* Remove Lead */}
                <button
                  type="button"
                  disabled={
                    !!deletingId ||
                    !!updatingId ||
                    !!detailsLoadingId ||
                    exporting
                  }
                  onClick={() =>
                    handleRemoveLead(lead._id)
                  }
                  className="mt-5 inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={16} />
                  {deletingId === lead._id
                    ? "Removing..."
                    : "Remove Lead"}
                </button>

              </div>
            );
          })}

        </div>

      ) : (

        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">

          <FolderOpen size={40} className="mx-auto mb-4 text-[#071B49]" />
          <h2 className="break-words text-xl font-semibold tracking-tight text-[#071B49]">
            No Leads Available
          </h2>

          <p className="mt-2 text-gray-500">
            You have no saved leads right now.
          </p>
          <Link to="/" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#071B49] px-5 py-3 text-sm font-semibold text-white"><Search size={17} /> Search Leads</Link>

        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2">

          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() =>
              setCurrentPage(currentPage - 1)
            }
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
              onClick={() =>
                setCurrentPage(page)
              }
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
            onClick={() =>
              setCurrentPage(currentPage + 1)
            }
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
