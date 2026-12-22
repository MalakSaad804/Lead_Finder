import { businessMapLink, embeddedBusinessMap } from "../utils/businessPresentation";

export default function BusinessContactMap({ place, websiteLink, evidence, onInspect, showMap, onToggleMap }) {
  const mapLink = businessMapLink(place);
  // Deliberately separate from the server's Places key. Public browser key only.
  const embedUrl = embeddedBusinessMap(place, import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY);

  return (
    <div className="space-y-3 rounded-lg border border-gray-200 p-4 text-sm">
      <div className="space-y-2">
        <p><strong className="text-[#071B49]">Business phone:</strong> {place.phone || "Not returned in this search"}</p>
        {websiteLink && <p className="break-all"><strong className="text-[#071B49]">Website:</strong>{" "}
          <a href={websiteLink} target="_blank" rel="noopener noreferrer" className="underline">{place.website}</a></p>}
        <div>
          <p className="font-semibold text-[#071B49]">Published WhatsApp contact</p>
          {!evidence ? <p>Not inspected</p> : evidence.contacts.length > 0 ?
            evidence.contacts.map(contact => <div key={contact.number} className="mt-1">
              <p className="text-lg font-semibold text-[#071B49]">{contact.number}</p>
              <p className="break-all text-xs">Source: {contact.pageUrl}</p>
            </div>) : <p>Not detected on inspected pages.</p>}
          {evidence && <div className="mt-2 space-y-1 text-xs">
            <p>Known chat widgets: {evidence.widgetStatus}</p>
            <p>{evidence.complete ? "Static inspection completed." : "Inspection incomplete."} User-linked site; business identity and WhatsApp activity not verified.</p>
            {evidence.inspectedAt && <p>Inspected: {new Date(evidence.inspectedAt).toLocaleString()}</p>}
          </div>}
          <button type="button" disabled={!onInspect} onClick={onInspect} className="mt-2 rounded-lg border border-[#071B49] px-3 py-2 font-semibold text-[#071B49]">
            {evidence ? "Reinspect authorized website" : "Check authorized website"}
          </button>
        </div>
      </div>
      <div className="border-t border-gray-200 pt-3">
        <p className="font-semibold text-[#071B49]">Location</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {mapLink && <a href={mapLink} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#071B49] px-4 py-2 font-semibold text-white">View Google Maps ↗</a>}
          {embedUrl && <button type="button" aria-expanded={showMap} onClick={onToggleMap} className="rounded-lg border border-[#071B49] px-4 py-2 font-semibold text-[#071B49]">{showMap ? "Hide map" : "Show map here"}</button>}
        </div>
        {embedUrl && showMap && <iframe title={`Google Map: ${place.name || "Business"}`} src={embedUrl} loading="lazy" width="100%" height="240" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="mt-3 min-w-[200px] rounded-lg border border-gray-200" />}
        {!mapLink && !embedUrl && <p>Map location unavailable.</p>}
      </div>
    </div>
  );
}
