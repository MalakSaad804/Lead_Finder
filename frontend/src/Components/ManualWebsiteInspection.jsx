import { useEffect, useRef, useState } from "react";
import backendApi from "../api/backendApi";

const claimLabel = {
  manual_claim: "Published human-support claim",
  automated_claim: "Published automation claim",
  conflicting_claim: "Conflicting published claims",
  unknown: "Unknown",
};

export default function ManualWebsiteInspection({ selectedBusiness = null, onInspected, onClearSelection }) {
  const [availability, setAvailability] = useState(null);
  const [website, setWebsite] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const request = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    backendApi.get("/website-inspection/availability", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setAvailability(data); })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability({ ready: false, message: "Manual inspection availability could not be checked. Refresh the page." });
      });
    return () => { controller.abort(); request.current?.abort(); };
  }, []);

  const changeWebsite = value => {
    setWebsite(value);
    setAuthorized(false);
    setReport(null);
    setError("");
  };

  const inspect = async event => {
    event.preventDefault();
    if (request.current || !availability?.ready || !website.trim() || !authorized) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    setReport(null);
    try {
      const { data } = await backendApi.post("/website-inspection", {
        website: website.trim(),
        authorized: true,
      }, { signal: controller.signal });
      if (!controller.signal.aborted) {
        if (data.success === true) {
          setReport(data);
          onInspected?.(data);
        }
        else setError(data.message || "Inspection did not complete.");
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err.response?.data?.message || "Website inspection failed. Please try again.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
  };

  const contacts = report?.whatsappContacts || [];
  const widgets = report?.chatWidgets || [];

  return (
    <section className="mt-6 rounded-xl border border-[#071B49] bg-white p-6" aria-labelledby="manual-inspection-heading">
      <h2 id="manual-inspection-heading" className="text-xl font-bold text-[#071B49]">Inspect Business Website</h2>
      <p className="mt-2 text-sm text-gray-700">Check a website you own or have permission to inspect for published WhatsApp contact links and known chat widgets. Independent of Google Places and background search.</p>
      {selectedBusiness && <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#071B49] p-3 text-sm">
        <p>Link inspection evidence to: <strong>{selectedBusiness.name}</strong>. The website must be independently authorized and belong to this business.</p>
        <button type="button" onClick={onClearSelection} className="shrink-0 underline">Clear selection</button>
      </div>}
      <form onSubmit={inspect} className="mt-4 space-y-3">
        <label htmlFor="inspection-website" className="block text-sm font-semibold">Website URL</label>
        <input id="inspection-website" type="text" inputMode="url" maxLength={2048} required value={website}
          onChange={event => changeWebsite(event.target.value)} disabled={loading}
          placeholder="https://your-business.example" className="w-full rounded-lg border border-[#071B49] p-3 text-sm" />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={authorized} onChange={event => setAuthorized(event.target.checked)} disabled={loading} required className="mt-1 accent-[#071B49]" />
          I have permission to inspect this website and its public contact pages. I am not submitting it from a restricted data source. {selectedBusiness && "I confirm that this site belongs to the selected business."}
        </label>
        {availability?.ready !== true && <p role="status" className="text-sm">{availability?.message || "Checking inspection availability..."}</p>}
        <button type="submit" disabled={loading || !availability?.ready || !website.trim() || !authorized}
          className="rounded-lg bg-[#071B49] px-5 py-3 font-semibold text-white disabled:opacity-50">
          {loading ? "Inspecting website..." : "Inspect Website"}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-lg border border-[#071B49] p-3 text-sm">{error}</p>}
      {report && <div aria-live="polite" className="mt-5 space-y-4 border-t border-gray-200 pt-4">
        <div>
          <h3 className="font-semibold text-[#071B49]">Published WhatsApp numbers</h3>
          {contacts.length === 0 ? <p className="text-sm">No valid WhatsApp contact link detected on inspected pages.</p> :
            contacts.map(contact => <div key={contact.number} className="mt-2 rounded-lg border border-gray-200 p-3 text-sm">
              <p className="text-lg font-semibold text-[#071B49]">{contact.number}</p>
              <p>Operation: {claimLabel[contact.operationClaim] || "Unknown"}</p>
              <p className="break-all">Source: {contact.pageUrl}</p>
              {contact.excerpt && <p>Published wording: “{contact.excerpt}”</p>}
            </div>)}
        </div>
        <div>
          <h3 className="font-semibold text-[#071B49]">Known chat widgets</h3>
          <p className="text-sm">{report.chatWidgetStatus === "detected" ? "Detected" :
            report.chatWidgetStatus === "not_detected_static" ? "Not detected on inspected static pages" : "Unknown"}</p>
          {widgets.map(widget => <p key={widget.name} className="break-all text-sm">{widget.name} — {widget.type.replaceAll("_", " ")} · {widget.pageUrl}</p>)}
        </div>
        <p className="text-sm">Pages inspected: {report.pagesInspected?.length || 0} · {report.inspectionComplete ? "Static inspection completed" : "Inspection incomplete"}</p>
        {report.pagesInspected?.map(page => <p key={page.url} className="break-all text-xs">{page.url}</p>)}
        <p className="text-xs">Published evidence only. WhatsApp activity, actual manual operation and chatbot absence have not been verified. No messages were sent.</p>
      </div>}
    </section>
  );
}
