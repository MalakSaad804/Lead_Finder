import LeadFinderSearch from "./Search";
import { Users, Flame, MessageCircle, Globe2, Upload, Download, Plus, Mail, Globe, RefreshCw, Search, ArrowUpRight, CalendarDays, ChartPie, ChartNoAxesColumnIncreasing, History } from "lucide-react";
import * as XLSX from "xlsx";
import { getBusinessFields, safeWebsite } from "../Components/DashboardResults";
import { useNavigate } from "react-router-dom";

import React, { useEffect, useState } from "react";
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

  const [importing,setImporting] = useState(false);
  const [notice,setNotice] = useState("");
  const [exporting,setExporting] = useState(false);
  const [importRows,setImportRows] = useState(null);

  const loaded = recentLeads.map(lead => ({
    lead, contacts: getBusinessFields(lead)
  }));

  const countWith = test => loaded.filter(test).length;
  const percent = count => loaded.length
    ? Math.round(count * 100 / loaded.length)
    : null;

  const statsReady = isAuthenticated &&
    !dashboardLoading && !dashboardError;

  const whatsappCount = countWith(
    ({contacts}) => contacts.whatsappNumbers.length > 0
  );

  const emailCount = countWith(
    ({contacts}) => contacts.emails.length > 0
  );

  const websiteCount = countWith(
    ({lead}) => Boolean(safeWebsite(lead.website))
  );

  const countryCount = new Set(
    recentLeads.map(l =>
      String(l.country || "").trim().toLowerCase()
    ).filter(Boolean)
  ).size;

  const stats = [
    {title:"Saved leads", value:dashboardData.totalLeads, icon:Users, color:"navy"},
    {title:"Hot leads", value:dashboardData.hotLeads, icon:Flame, color:"red"},
    {title:"With WhatsApp", value:whatsappCount, icon:MessageCircle, color:"green", coverage:percent(whatsappCount)},
    {title:"With email", value:emailCount, icon:Mail, color:"navy", coverage:percent(emailCount)},
    {title:"With website", value:websiteCount, icon:Globe, color:"navy", coverage:percent(websiteCount)},
    {title:"Countries", value:countryCount, icon:Globe2, color:"navy"}
  ];

  const quickLinks = [
    {title:"My Leads", path:"/leads", icon:Users},
    {title:"Lead Scoring", path:"/scoring", icon:ChartNoAxesColumnIncreasing},
    {title:"Follow-ups", path:"/follow-ups", icon:CalendarDays},
    {title:"Analytics", path:"/analytics", icon:ChartPie},
    {title:"Export History", path:"/history", icon:History}
  ];
  const openManual = () => {
    if (!isAuthenticated) return navigate("/login");
    setFormError(""); setIsModalOpen(true);
  };
  const selectImport = async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setNotice("");
    try {
      if (file.size > 5*1024*1024) throw new Error("File must be smaller than 5 MB.");
      const wb = XLSX.read(await file.arrayBuffer(), {type:"array"});
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval:"", raw:false});
      if (!rows.length || rows.length > 50) throw new Error("Select a file containing 1â€“50 businesses.");
      const normalized = rows.map(row => {
        const r = Object.fromEntries(Object.entries(row).map(([k,v])=>[k.trim().toLowerCase(),String(v ?? "").trim()]));
        return {name:r.name || r["business name"] || r["company name"] || "", country:r.country || "", city:r.city || "", niche:r.niche || r.industry || r["business niche"] || ""};
      });
      if (normalized.some(r=>Object.values(r).some(v=>!v))) throw new Error("Every row must have Name, Country, City and Niche.");
      setImportRows(normalized);
    } catch(err) { setNotice(err.message || "Unable to read import file."); }
  };
  const importConfirmed = async () => {
    if (!importRows || importing) return;
    setImporting(true); setNotice("");
    let saved=0, duplicates=0, failed=0;
    try {
      for(const row of importRows) {
        try {
          const r = await backendApi.post("/leads",{...row,source:"Manual",status:"New Lead"},getAuthConfig());
          if (r.data?.success === false || !r.data?.lead) failed++; else saved++;
        } catch(err) { if(err.response?.status===409) duplicates++; else failed++; }
      }
      setNotice(`Import finished: ${saved} saved, ${duplicates} duplicates, ${failed} failed.`);
      setImportRows(null);
      await fetchDashboardData();
    } finally { setImporting(false); }
  };
  const exportCsv = async () => {
    if (!isAuthenticated) return navigate("/login");
    if (exporting) return;
    setExporting(true); setNotice("");
    try {
      const config = getAuthConfig();
      const [l,h] = await Promise.all([backendApi.get("/leads",config),backendApi.get("/export-history/exported-leads",config)]);
      const already = new Set(h.data?.csvExportedLeadIds || []);
      const rows = (l.data?.leads || []).filter(lead=>!isGoogleLead(lead) && !already.has(lead._id));
      if (!rows.length) { setNotice("No new eligible leads to export."); return; }
      const safe = v => /^[\s]*[=+\-@]|^[\t\r\n]/.test(String(v??"")) ? "'"+String(v??"") : String(v??"");
      const data = rows.map(lead => {
        const f = getBusinessFields(lead);
        return {Name:safe(lead.name),Country:safe(lead.country),City:safe(lead.city),Niche:safe(lead.niche),Address:safe(f.addresses.join("; ")),Email:safe(f.emails.join("; ")),Phone:safe(f.phones.join("; ")),Website:safe(lead.website),WhatsApp:safe(f.whatsapp),WhatsAppNumber:safe(f.whatsappNumbers.join("; ")),WhatsAppLink:safe(f.whatsappNumbers.map(n=>"https://wa.me/"+n.slice(1)).join("; ")),Chatbot:safe(f.chatbot),Status:safe(lead.status)};
      });
      const fileName = "Lead_Finder_Leads.csv";
      const csv = XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(data));
      await backendApi.post("/export-history",{fileName,fileType:"CSV",totalLeads:rows.length,leadIds:rows.map(r=>r._id)},config);
      const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}));
      const a=document.createElement("a");a.href=url;a.download=fileName;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setNotice(`Exported ${rows.length} new leads.`);
    } catch(err) {setNotice(err.response?.data?.message || err.message || "Export failed.");}
    finally {setExporting(false);}
  };

  return (
    <div className="lf-dashboard">
      <div className="lf-welcome">
        <div><h1 id="lf-dashboard-welcome-title">Welcome, {user?.name?.split(" ")[0] || "Guest"}</h1></div>
        <div className="lf-toolbar">
          {isAuthenticated && (
            <button
              className="lf-btn lf-outline"
              type="button"
              onClick={()=>fetchDashboardData()}
              disabled={dashboardLoading}
            >
              <RefreshCw size={17}/> Refresh
            </button>
          )}
          {isAuthenticated && <label className="lf-btn lf-outline lf-import"><Upload size={17}/> Import<input type="file" accept=".csv,.xlsx,.xls" onChange={selectImport} disabled={importing} /></label>}
          <button className="lf-btn lf-outline" type="button" onClick={exportCsv} disabled={exporting}><Download size={17}/> {exporting?"Exportingâ€¦":"Export CSV"}</button>
          <button className="lf-btn lf-primary" type="button" onClick={openManual}><Plus size={18}/> Add lead</button>
        </div>
      </div>
      {notice && <p className="lf-notice" role="status">{notice}</p>}
      {dashboardError && isAuthenticated && <p role="alert" className="lf-error">{dashboardError} <button onClick={()=>fetchDashboardData()} type="button" className="lf-btn lf-outline">Retry</button></p>}
      <div className="lf-metrics lf-overview-metrics">
        {stats.map(({title,value,icon:Icon,color,coverage}) => (
          <div className="lf-metric" key={title}>
            <div className="lf-metric-top">
              <span className={"lf-metric-icon lf-icon-"+color}>
                <Icon size={20}/>
              </span>
              <p>{title}</p>
            </div>

            <strong>{statsReady ? value : "—"}</strong>

            {statsReady && coverage != null && (
              <div className="lf-coverage"
                title="Share of loaded saved leads">
                <div className="lf-coverage-track"
                  role="progressbar"
                  aria-label={title+" coverage"}
                  aria-valuenow={coverage}
                  aria-valuemin={0}
                  aria-valuemax={100}>
                  <span style={{width:coverage+"%"}}/>
                </div>
                <small>{coverage}%</small>
              </div>
            )}
          </div>
        ))}
      </div>

      {isAuthenticated && (
        <nav className="lf-dashboard-shortcuts"
          aria-label="Workspace shortcuts">

          <button className="lf-shortcut lf-discover-shortcut"
            type="button"
            onClick={()=>document.getElementById("lf-find-businesses")?.scrollIntoView({block:"start"})}>
            <Search size={17}/> Find businesses
          </button>

          {quickLinks.map(({title,path,icon:Icon}) => (
            <button className="lf-shortcut"
              key={path}
              type="button"
              onClick={()=>navigate(path)}>
              <Icon size={17}/>
              {title}
              <ArrowUpRight size={12}/>
            </button>
          ))}
        </nav>
      )}

      {isAuthenticated ? <div id="lf-find-businesses"><LeadFinderSearch onLeadSaved={()=>fetchDashboardData()}/></div> : <div className="lf-panel lf-empty"><strong>Sign in to discover businesses</strong><button onClick={()=>navigate("/login")} className="lf-btn lf-primary">Sign in</button></div>}
      <ReusableModal isOpen={!!importRows} onClose={()=>!importing && setImportRows(null)} title="Import businesses">
        <p className="lf-muted">Ready to import {importRows?.length || 0} businesses as manual leads. Required columns: Name, Country, City, Niche. Duplicate checks are performed by the backend.</p>
        <button className="lf-btn lf-primary mt-4" type="button" disabled={importing} onClick={importConfirmed}>{importing?"Importingâ€¦":"Confirm import"}</button>
      </ReusableModal>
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
            To discover businesses, use Find businesses on the dashboard.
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

