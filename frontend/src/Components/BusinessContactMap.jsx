import {useState as useCompactMapState} from "react";
import {getBusinessFields as getCompactFields,getWhatsAppOperation as getCompactOperation,whatsappOperationLabel as compactOperationLabel} from "./DashboardResults";
import { MapPin, Phone, Globe, MessageCircle, Bot, Target, ClipboardCheck } from "lucide-react";

import {
  embeddedBusinessMap,
} from "../utils/businessPresentation";

// Validate external links
function safeUrl(value) {
  try {
    const url = new URL(value);

    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

// Normalize text for comparison
function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Remove duplicate records
function uniqueRecords(records, field) {
  const seen = new Set();

  return records.filter(record => {
    const key = normalizeText(record?.[field]);

    if (!key || seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;
  });
}

// Build clean Google Maps query
function buildLocationQuery(place) {
  const parts = [];

  function addPart(value) {
    const text = String(value || "").trim();

    if (!text) return;

    const normalized = normalizeText(text);

    const exists = parts.some(part =>
      normalizeText(part) === normalized
    );

    if (!exists) {
      parts.push(text);
    }
  }

  addPart(place.name);

  const addressParts = String(
    place.address || ""
  )
    .split(",")
    .map(part => part.trim())
    .filter(Boolean);

  const countryAliases = {
    "saudi arabia": ["sa", "ksa", "saudi arabia"],
    "pakistan": ["pk", "pakistan"],
    "united arab emirates": ["ae", "uae"],
    "united kingdom": ["gb", "uk"],
    "united states": ["us", "usa"],
    "afghanistan": ["af"],
    "india": ["in"],
  };

  const country = normalizeText(place.country);

  const aliases = [
    country,
    ...(countryAliases[country] || []),
  ].filter(Boolean);

  for (const part of addressParts) {
    if (aliases.includes(normalizeText(part))) {
      continue;
    }

    addPart(part);
  }

  const city = normalizeText(place.city);

  const cityAlreadyIncluded = parts
    .slice(1)
    .some(part => {
      const text = ` ${normalizeText(part)} `;

      return city && text.includes(` ${city} `);
    });

  if (!cityAlreadyIncluded) {
    addPart(place.city);
  }

  addPart(place.country);

  return parts.join(", ");
}

// Clickable evidence source
function SourceLink({ url }) {
  const link = safeUrl(url);

  if (!link) return null;

  return (
    <p className="mt-2 break-all text-xs text-slate-500">
      Source:{" "}
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#071B49] underline"
      >
        {link}
      </a>
    </p>
  );
}

// Reusable information section
const sectionIcons = {
  "Business Address": MapPin,
  "Business Phone": Phone,
  "Business Website": Globe,
  "WhatsApp Number": MessageCircle,
  "Chatbot Status": Bot,
  "Lead Score": Target,
  "Inspection Status": ClipboardCheck,
  "Google Maps Location": MapPin,
};

function Section({ title, children }) {
  const Icon = sectionIcons[title];

  return (
    <div className="space-y-2 border-t border-slate-200 pt-4">
      <p className="flex items-center gap-2 font-semibold text-[#071B49]">
        {Icon && <Icon size={17} aria-hidden="true" />}
        {title}
      </p>

      {children}
    </div>
  );
}

// Friendly widget status
function formatWidgetStatus(status) {
  const labels = {
    not_detected_static:
      "No known widget detected in static HTML",

    detected:
      "Chat widget detected",

    unknown:
      "Unknown",

    incomplete:
      "Inspection incomplete",
  };

  return labels[status] ||
    status ||
    "Unknown";
}

export default function BusinessContactMap({
  place = {},
  showName = true,
  websiteLink,
  evidence,
  onInspect,
  showMap,
  onToggleMap,
}) {
  // Business location
  const locationQuery =
    buildLocationQuery(place);

  const latitude = Number(place.latitude);
  const longitude = Number(place.longitude);

  const hasCoordinates =
    place.latitude != null &&
    place.longitude != null &&
    place.latitude !== "" &&
    place.longitude !== "" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  // Google Maps URL
  const mapQuery =
    locationQuery ||
    (hasCoordinates
      ? `${latitude},${longitude}`
      : "");

  const mapParams = new URLSearchParams({
    api: "1",
    query: mapQuery,
  });

  if (
    place.source === "Google Places" &&
    place.googlePlaceId
  ) {
    mapParams.set(
      "query_place_id",
      place.googlePlaceId
    );
  }

  let existingMapLink = null;

  try {
    const url = new URL(place.mapLink);

    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (
        url.hostname === "maps.google.com" ||
        (
          url.hostname === "www.google.com" &&
          url.pathname.startsWith("/maps")
        ) ||
        url.hostname === "maps.app.goo.gl"
      )
    ) {
      existingMapLink = url.href;
    }
  } catch {
    // Use generated Google Maps URL
  }

  const mapLink =
    existingMapLink ||
    (
      mapQuery
        ? `https://www.google.com/maps/search/?${mapParams.toString()}`
        : null
    );

  // Optional configured Google Maps Embed
  const embedUrl = embeddedBusinessMap(
    place,
    import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY
  );

  // Business website
  const businessWebsite = safeUrl(
    websiteLink || place.website
  );

  // Business phone evidence
  const phoneRecords = [
    ...(Array.isArray(evidence?.businessPhones)
      ? evidence.businessPhones
      : []),

    ...(Array.isArray(place.businessPhones)
      ? place.businessPhones
      : []),
  ];

  if (place.phone) {
    phoneRecords.unshift({
      number: place.phone,
      pageUrl: place.phoneSource,
    });
  }

  const businessPhones = uniqueRecords(
    phoneRecords,
    "number"
  );

  // Business address evidence
  const addressRecords = [
    ...(Array.isArray(evidence?.businessAddresses)
      ? evidence.businessAddresses
      : []),

    ...(Array.isArray(place.businessAddresses)
      ? place.businessAddresses
      : []),
  ];

  if (place.address) {
    addressRecords.unshift({
      address: place.address,
      pageUrl: place.addressSource,
    });
  }

  const businessAddresses = uniqueRecords(
    addressRecords,
    "address"
  );

  // WhatsApp contacts
  const contacts = uniqueRecords(
    Array.isArray(evidence?.contacts)
      ? evidence.contacts
      : Array.isArray(place.whatsappContacts)
      ? place.whatsappContacts
      : [],
    "number"
  );

  // Chatbot status
  const chatbotFound =
    evidence?.chatbotFound ??
    place.chatbotFound;

  const chatbotStatus =
    chatbotFound === true
      ? "Detected"
      : chatbotFound === false
      ? "Not detected"
      : "Unknown - not verified";

  // Inspection status
  const inspected =
    Boolean(evidence) ||
    ["Completed", "Partial"].includes(
      place.inspectionStatus
    );

  const inspectedAt =
    evidence?.inspectedAt ||
    place.inspectedAt;

  const inspectionError =
    evidence?.inspectionError ||
    place.inspectionError;

  const widgetStatus =
    evidence?.widgetStatus ||
    evidence?.chatWidgetStatus ||
    place.chatWidgetStatus ||
    "unknown";

  const inspectionStatus =
    place.inspectionStatus ||
    (
      !evidence
        ? "Not inspected"
        : evidence.complete
        ? "Completed"
        : "Partial"
    );



  const [mapRequested,setMapRequested] = useCompactMapState(false);

  const visible = Boolean(showMap && mapRequested);

  const fields = getCompactFields(place,evidence);

  const operation = getCompactOperation(place,evidence,fields);

  const score = Math.max(0,Math.min(100,Number(place.leadScore)||0));

  const btn = "inline-flex rounded-md border border-blue-200 bg-white px-2 py-1 text-xs font-semibold text-[#071B49] hover:bg-blue-50";

  const source = url => {
    const href = safeUrl(url);

    return href ? (
      <a
        className={btn}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={href}
      >
        Source
      </a>
    ) : null;
  };

  function contactSource(value,kind) {

    for (const s of [
      place,evidence,place.evidence
    ].filter(Boolean)) {

      const records = kind==="email"
        ? (Array.isArray(s.businessEmails)
            ? s.businessEmails : [])
        : [
            ...(Array.isArray(s.whatsappContacts)
              ? s.whatsappContacts : []),
            ...(Array.isArray(s.contacts)
              ? s.contacts : [])
          ];

      const item = records.find(c=>
        c?.[kind==="email"?"email":"number"]===value &&
        safeUrl(c.pageUrl)
      );

      if(item) return item.pageUrl;

      const primary = kind==="email"
        ? s.email || s.businessEmail
        : s.whatsappNumber;

      if(primary===value) {
        const url = kind==="email"
          ? s.emailSource
          : s.whatsappEvidenceUrl;

        if(safeUrl(url)) return url;
      }
    }

    return null;
  }

  const row = (key,label,value,actions=null) => (

    <tr key={key}
      className="border-b border-slate-200 last:border-b-0">

      <th scope="row"
        className="bg-slate-50 px-2.5 py-1.5 text-left align-top text-xs font-semibold text-[#071B49]">
        {label}
      </th>

      <td
        className="px-2.5 py-1.5 align-top text-xs text-slate-800"
        style={{overflowWrap:"anywhere"}}>
        {value}
      </td>

      <td className="px-2.5 py-1.5 align-top text-xs">
        <div className="flex flex-wrap gap-1">
          {actions || "-"}
        </div>
      </td>

    </tr>
  );

  return (

    <div className="min-w-0">

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">

        <table
          aria-label="Business contact and inspection details"
          className="w-full min-w-[460px] table-fixed border-collapse">

          <colgroup>
            <col style={{width:"21%"}}/>
            <col style={{width:"54%"}}/>
            <col style={{width:"25%"}}/>
          </colgroup>

          <thead className="bg-[#071B49] text-white text-left">
            <tr>
              <th scope="col" className="px-2.5 py-2 text-xs">Field</th>
              <th scope="col" className="px-2.5 py-2 text-xs">Information</th>
              <th scope="col" className="px-2.5 py-2 text-xs">Source / action</th>
            </tr>
          </thead>

          <tbody>

            {(typeof showName==="undefined" || showName) &&
              row("name","Business",place.name || "Unavailable")
            }

            {row("city","Location",
              [place.city,place.country].filter(Boolean).join(", ") || "Unavailable"
            )}

            {businessAddresses.length
              ? businessAddresses.map((a,i)=>
                  row("a"+i,"Address",a.address,source(a.pageUrl))
                )
              : row("a","Address","Unavailable")
            }

            {businessAddresses.length>1 &&
              row("branches","Branches","Multiple addresses; exact branch not verified.")
            }

            {businessPhones.length
              ? businessPhones.map((p,i)=>{
                  const n=String(p.number||"");

                  return row("p"+i,"Phone",n,
                    <>
                      {/^[+][1-9][0-9]{7,14}$/.test(n) &&
                        <a href={"tel:"+n} className={btn}>Call</a>
                      }
                      {source(p.pageUrl)}
                    </>
                  );
                })
              : row("p","Phone","Unavailable")
            }

            {fields.emails.length
              ? fields.emails.map((email,i)=>row(
                  "e"+i,"Email",
                  <a href={"mailto:"+email} className="underline font-medium">
                    {email}
                  </a>,
                  source(contactSource(email,"email"))
                ))
              : row("e","Email","No public email found")
            }

            {row("web","Website",
              businessWebsite
                ? new URL(businessWebsite).hostname
                : "Unavailable",
              businessWebsite &&
                <a href={businessWebsite}
                  className={btn}
                  target="_blank"
                  rel="noopener noreferrer">
                  Open
                </a>
            )}

            {operation.contacts.length
              ? operation.contacts.map((c,i)=>row(
                  "wa"+i,
                  "WhatsApp",
                  <span className="flex flex-wrap items-center gap-2">
                    <strong>{c.number}</strong>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold">
                      {compactOperationLabel(c.type)}
                    </span>
                  </span>,
                  <>
                    <a
                      href={"https://wa.me/"+c.number.slice(1)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btn}>
                      Open
                    </a>
                    {source(contactSource(c.number,"number"))}
                  </>
                ))
              : row("wa","WhatsApp",
                  fields.whatsapp==="No"
                    ? "No published number found"
                    : "Unknown"
                )
            }

            {row("bot","Chatbot",
              chatbotStatus+
              (evidence?.chatbotName || place.chatbotName
                ? " - "+(evidence?.chatbotName || place.chatbotName)
                : "")
            )}

            {row("widget","Chat widget",formatWidgetStatus(widgetStatus))}

            {place.leadScore!=null && row(
              "score","Lead score",
              <div className="flex flex-wrap items-center gap-2">

                <strong>{place.leadScore}/100</strong>

                <span className="rounded bg-[#071B49] px-2 py-0.5 text-white">
                  {place.leadCategory || "Unknown"}
                </span>

                <div
                  role="progressbar"
                  aria-label="Lead score"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={score}
                  className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"
                >
                  <div className="h-full bg-[#071B49]"
                    style={{width:score+"%"}}/>
                </div>

              </div>
            )}

            {row("inspection","Inspection",
              <>
                <strong>{inspectionStatus}</strong>

                {inspectionError &&
                  <span className="block text-red-700">
                    {String(inspectionError)}
                  </span>
                }
              </>,
              onInspect &&
                <button type="button"
                  className={btn} onClick={onInspect}>
                  {inspected?"Reinspect":"Inspect"}
                </button>
            )}

            {inspectedAt &&
              row("time","Last inspected",new Date(inspectedAt).toLocaleString())
            }

            {hasCoordinates &&
              row("coordinates","Coordinates",
                "Lat: "+latitude+" | Lng: "+longitude,
                source(place.locationSource)
              )
            }

            {row("map","Google Maps",
              fields.addresses[0] ||
              [place.city,place.country].filter(Boolean).join(", ") ||
              locationQuery || "Unavailable",
              <>

                {mapLink &&
                  <a href={mapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btn}>
                    View map
                  </a>
                }

                {embedUrl && onToggleMap &&
                  <button type="button"
                    className={btn}
                    aria-expanded={visible}
                    onClick={()=>{
                      const next=!visible;
                      setMapRequested(next);
                      if(Boolean(showMap)!==next)onToggleMap();
                    }}>
                    {visible?"Hide map":"Show map"}
                  </button>
                }

              </>
            )}

          </tbody>

        </table>

      </div>

      {embedUrl && visible &&
        <iframe
          title={"Google Map: "+(place.name||"Business")}
          src={embedUrl}
          loading="lazy"
          width="100%"
          height="240"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="mt-2 rounded-lg border border-slate-200"
        />
      }

      <p className="mt-2 text-[11px] text-slate-500">
        Published contact details, identity, WhatsApp operation and
        map location are not independently verified.
      </p>

    </div>
  );
}
