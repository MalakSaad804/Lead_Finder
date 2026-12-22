import { businessMapLink, embeddedBusinessMap } from "../utils/businessPresentation";

// Result data comes in the same poll as the qualified result; no extra inspection request.
export default function AutomaticContactMap({ result }) {
  const evidence = result.liveContactEvidence;
  const place = { ...result, name: result.niche + " in " + result.city };
  const mapLink = businessMapLink(place);
  const embedUrl = embeddedBusinessMap(place, import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY);
  return (
    <div className="min-w-[220px] space-y-3">
      <div>
        <p className="font-semibold text-[#071B49]">Published WhatsApp</p>
        {evidence?.contacts?.length ? <>
          {evidence.contacts.map(contact => (
            <div key={contact.number} className="mt-2">
              <p className="text-base font-semibold text-[#071B49]">{contact.number}</p>
              <a href={contact.pageUrl} target="_blank" rel="noopener noreferrer" className="break-all text-xs underline">Contact source</a>
            </div>
          ))}
          <p className="mt-2 text-xs">Known chat widgets: {evidence.chatWidgetStatus === "detected" ?
            "Detected" : evidence.chatWidgetStatus === "not_detected_static" ?
              "Not detected on inspected static pages" : "Unknown"}</p>
          <p className="mt-1 text-xs">Published contact; WhatsApp activity and manual operation are not verified.</p>
          <p className="mt-1 text-xs">Inspected: {new Date(evidence.inspectedAt).toLocaleString()}</p>
        </> : <p className="text-xs">Live contact evidence unavailable or expired. No number assumed.</p>}
      </div>
      {mapLink && <a href={mapLink} target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg bg-[#071B49] px-3 py-2 font-semibold text-white">View Google Maps ↗</a>}
      {embedUrl && <iframe title={`Google Map: ${result.niche} in ${result.city} (${result.googlePlaceId})`}
        src={embedUrl} loading="lazy" width="100%" height="200" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
        className="rounded-lg border border-gray-200" />}
    </div>
  );
}
