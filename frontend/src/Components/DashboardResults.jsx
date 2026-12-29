import { useState } from "react";
import { Mail, Phone, MapPin, ExternalLink, ChevronDown, ChevronUp } from "lucide-react";

const arr = value => Array.isArray(value) ? value : value ? [value] : [];
const unique = values => [...new Set(values.map(v => String(v || "").trim()).filter(Boolean))];
const values = (items, key) => arr(items).map(v => typeof v === "string" ? v : v?.[key]);
const phone = value => /^\+?[1-9]\d{7,14}$/.test(String(value || "").replace(/[\s()-]/g, "")) ? String(value).replace(/[\s()-]/g,"") : "";
function whatsappNumber(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const n = phone(text);
  if (n && n.startsWith("+")) return n;
  try {
    const u = new URL(text);
    const digits = u.hostname === "wa.me" ? u.pathname.split("/")[1] :
      ["api.whatsapp.com","web.whatsapp.com"].includes(u.hostname) ? u.searchParams.get("phone") : "";
    return /^\d{8,15}$/.test(digits || "") ? "+" + digits : "";
  } catch { return ""; }
}
export const safeWebsite = value => {
  try { const u = new URL(value); return ["http:","https:"].includes(u.protocol) && !u.username && !u.password ? u.href : ""; } catch { return ""; }
};
export function getBusinessFields(place = {}, evidence = {}) {
  evidence = evidence || {};
  const contacts = [...arr(place.whatsappContacts), ...arr(evidence.contacts), ...arr(evidence.whatsappContacts)];
  const whatsappNumbers = unique([place.whatsappNumber, place.whatsappLink, evidence.whatsappNumber, evidence.whatsappLink, ...contacts.flatMap(c => typeof c === "string" ? [c] : [c?.number,c?.link])].map(whatsappNumber));
  const addresses = unique([place.address, evidence.address, ...values(place.businessAddresses,"address"), ...values(evidence.businessAddresses,"address")]);
  const emails = unique([place.email, place.businessEmail, evidence.email, ...values(place.emails,"email"), ...values(place.emailAddresses,"address"), ...values(place.businessEmails,"email"), ...values(evidence.emails,"email"), ...values(evidence.emailAddresses,"address"), ...values(evidence.businessEmails,"email")]).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  const phones = unique([place.phone, evidence.phone, ...values(place.businessPhones,"number"), ...values(evidence.businessPhones,"number")].map(phone));
  const chatbot = evidence.chatbotFound === true || place.chatbotFound === true ? "Yes" : evidence.chatbotFound === false || place.chatbotFound === false ? "No" : "Unknown";
  const inspected = place.inspectionStatus === "Completed" || evidence.complete === true;
  const whatsapp = whatsappNumbers.length ? "Yes" : place.whatsappFound === false && inspected ? "No" : "Unknown";
  return { addresses, emails, phones, whatsappNumbers, whatsapp, chatbot };
}

export const whatsappOperationLabel = type => ({
      manual: "Manual claim",
      automated: "Automated claim",
      conflicting: "Mixed claims",
      unknown: "Unknown",
      none: "No WhatsApp"
    }[type] || "Unknown");

export function getWhatsAppOperation(
  place = {},
  evidence = {},
  fields = getBusinessFields(place,evidence)
) {
  const numbers = new Map(
    fields.whatsappNumbers.map(n => [n, []])
  );

  const types = {
    manual_claim:"manual",
    automated_claim:"automated",
    conflicting_claim:"conflicting"
  };

  function add(number, claim, excerpt, pageUrl) {
    const n = whatsappNumber(number);
    const url = safeWebsite(pageUrl);
    const type = types[claim];
    const text = String(excerpt || "").trim().slice(0,500);

    if (
      !numbers.has(n) ||
      !url ||
      !["manual","automated","conflicting"].includes(type) ||
      (!text && type !== "conflicting")
    ) return;

    const entries = numbers.get(n);

    if (!entries.some(e =>
      e.type === type && e.url === url && e.excerpt === text
    )) {
      entries.push({type,url,excerpt:text});
    }
  }

  for (const source of [place,place.evidence,evidence].filter(Boolean)) {
    for (const contact of [
      ...arr(source.whatsappContacts),
      ...arr(source.contacts)
    ]) {
      if (!contact || typeof contact !== "object") continue;

      const n = contact.number || contact.link;

      add(n,contact.operationClaim,contact.excerpt,contact.pageUrl);

      for (const item of arr(contact.operationEvidence)) {
        if (item && typeof item === "object") {
          add(n,item.claim,item.excerpt,item.pageUrl);
        }
      }
    }

    add(
      source.whatsappNumber || source.whatsappLink,
      source.whatsappOperationClaim,
      source.whatsappClaimExcerpt,
      source.whatsappEvidenceUrl
    );
  }

  const classify = entries => {
    const found = new Set(entries.map(e=>e.type).filter(
      t=>["manual","automated","conflicting"].includes(t)
    ));

    return found.has("conflicting") || found.size > 1
      ? "conflicting"
      : found.has("manual")
        ? "manual"
        : found.has("automated")
          ? "automated"
          : "unknown";
  };

  const contacts = [...numbers].map(([number,entries]) => ({
    number,
    type:classify(entries),
    evidence:entries
  }));

  return {
    type: contacts.length ? classify(contacts) : "none",
    contacts
  };
}

export default function BusinessResultsTable({children}) {
  return <div className="lf-business-table" role="table" aria-label="Discovered businesses">
    <div className="lf-business-grid lf-table-head" role="row">{["Business","Location","Phone","Email","Website","WhatsApp","Chatbot","Action"].map(t=><div role="columnheader" key={t}>{t}</div>)}</div>
    {children}
  </div>;
}

function Status({value}) {
  return <span className={`lf-chip ${value === "Yes" ? "lf-chip-yes" : value === "No" ? "lf-chip-no" : ""}`}>{value}</span>;
}


function OperationBadge({type}) {
  const colors = {
    manual: "bg-emerald-50 text-emerald-800 border-emerald-200",
    automated: "bg-blue-50 text-blue-800 border-blue-200",
    conflicting: "bg-amber-50 text-amber-800 border-amber-200",
    unknown: "bg-slate-100 text-slate-700 border-slate-200"
  };

  return (
    <span className={
      "inline-flex rounded-md border px-2 py-1 text-[11px] font-semibold " +
      (colors[type] || colors.unknown)
    }>
      {whatsappOperationLabel(type)}
    </span>
  );
}

function EvidenceSource({url,label="Source"}) {
  const href = safeWebsite(url);

  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={href}
      className="inline-flex max-w-full items-center gap-1 break-all text-xs font-semibold text-[#071B49] underline underline-offset-2"
    >
      {label} <ExternalLink size={11}/>
    </a>
  );
}

function getNumberSources(place,evidence,number) {
  const urls = [];

  for (const source of [
    place,
    place?.evidence,
    evidence
  ].filter(Boolean)) {

    for (const c of [
      ...arr(source.whatsappContacts),
      ...arr(source.contacts)
    ]) {
      if (!c || typeof c !== "object") continue;

      if (
        (whatsappNumber(c.number) ||
          whatsappNumber(c.link)) === number
      ) {
        urls.push(safeWebsite(c.pageUrl));
      }
    }

    if (
      (whatsappNumber(source.whatsappNumber) ||
        whatsappNumber(source.whatsappLink)) === number
    ) {
      urls.push(
        safeWebsite(source.whatsappEvidenceUrl)
      );
    }
  }

  return unique(urls);
}

function ClaimLine({item}) {
  const excerpt = item.excerpt || "";

  return (
    <div className="min-w-0 rounded-lg bg-white/80 px-2.5 py-2 text-xs text-slate-700">

      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="font-semibold">
          {whatsappOperationLabel(item.type)}
        </span>

        <EvidenceSource url={item.url}/>
      </div>

      {excerpt.length > 160 ? (
        <details className="mt-1">

          <summary className="cursor-pointer break-words">
            {excerpt.slice(0,157)}...
          </summary>

          <p className="mt-1 break-words">
            {excerpt}
          </p>

        </details>
      ) : excerpt && (
        <p className="mt-1 break-words">
          {excerpt}
        </p>
      )}

    </div>
  );
}

function ContactEvidence({contact,place,evidence}) {
  const sources = getNumberSources(
    place,
    evidence,
    contact.number
  );

  const firstByType = [...new Map(
    contact.evidence.map(item=>[item.type,item])
  ).values()];

  const additional = contact.evidence.filter(
    item=>!firstByType.includes(item)
  );

  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-2">

        <strong className="break-all text-sm text-[#071B49]">
          {contact.number}
        </strong>

        <OperationBadge type={contact.type}/>

      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">

        {sources.length ? (
          <EvidenceSource
            url={sources[0]}
            label="Number source"
          />
        ) : (
          <span className="text-slate-500">
            Number source unavailable
          </span>
        )}

        <a
          href={"https://wa.me/"+contact.number.slice(1)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#071B49] underline"
        >
          WhatsApp <ExternalLink size={11}/>
        </a>

      </div>

      {sources.length > 1 && (
        <details className="mt-1 text-xs">

          <summary className="cursor-pointer text-slate-600">
            Other number sources ({sources.length-1})
          </summary>

          <div className="mt-1 flex flex-wrap gap-2">
            {sources.slice(1).map(url=>
              <EvidenceSource
                key={url}
                url={url}
                label={new URL(url).hostname}
              />
            )}
          </div>

        </details>
      )}

      {firstByType.length ? (
        <div className="mt-2 space-y-1 rounded-lg bg-slate-50 p-1">

          {firstByType.map((item,i)=>
            <ClaimLine key={i} item={item}/>
          )}

          {additional.length>0 && (
            <details className="px-1 py-1 text-xs">

              <summary className="cursor-pointer font-semibold text-[#071B49]">
                More evidence ({additional.length})
              </summary>

              <div className="mt-1 space-y-1">
                {additional.map((item,i)=>
                  <ClaimLine key={i} item={item}/>
                )}
              </div>

            </details>
          )}

        </div>

      ) : (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          No WhatsApp-specific operation claim found.
        </p>
      )}

    </div>
  );
}

function CompactEvidence({
  place,
  evidence,
  fields,
  operation,
  details,
  fullDetails,
  onToggleFull
}) {
  const contactCard = c => (
    <ContactEvidence
      key={c.number}
      contact={c}
      place={place}
      evidence={evidence}
    />
  );

  return (
    <div className="lf-evidence">

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">

        <div className="flex flex-wrap items-center gap-2">

          <strong className="text-sm text-[#071B49]">
            WhatsApp evidence
          </strong>

          <Status value={fields.whatsapp}/>

        </div>

        <span className="text-xs text-slate-600">
          Website chatbot: <strong>{fields.chatbot}</strong>
        </span>

      </div>

      {operation.contacts.length ? (
        <>

          <div className={
            "grid gap-2 " +
            (operation.contacts.length>1
              ? "sm:grid-cols-2"
              : "")
          }>
            {operation.contacts.slice(0,2).map(contactCard)}
          </div>

          {operation.contacts.length>2 && (
            <details className="mt-2 rounded-lg border border-slate-200 bg-white p-2 text-xs">

              <summary className="cursor-pointer font-semibold text-[#071B49]">
                Other WhatsApp numbers ({operation.contacts.length-2})
              </summary>

              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {operation.contacts.slice(2).map(contactCard)}
              </div>

            </details>
          )}

        </>
      ) : (
        <p className="rounded-lg bg-white p-2 text-xs text-slate-600">
          {fields.whatsapp==="No"
            ? "No published WhatsApp number found."
            : "WhatsApp evidence is insufficient."}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">

        <p className="text-xs leading-relaxed text-slate-500">
          Published evidence, not independent verification.
        </p>

        {details && (
          <button
            type="button"
            aria-expanded={fullDetails}
            onClick={onToggleFull}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#071B49] hover:bg-blue-50"
          >
            {fullDetails
              ? "Hide full details"
              : "All contacts & map"}

            {fullDetails
              ? <ChevronUp size={13}/>
              : <ChevronDown size={13}/>}
          </button>
        )}

      </div>

      {fullDetails && (
        <div className="mt-2 border-t border-slate-200 pt-3">

          {fields.emails.length>0 && (
            <div className="mb-3 space-y-1 text-xs">

              <strong>Email contacts</strong>

              {fields.emails.map(email=>
                <a
                  key={email}
                  href={"mailto:"+email}
                  className="block break-all text-[#071B49] underline"
                >
                  {email}
                </a>
              )}

            </div>
          )}

          {details}

        </div>
      )}

    </div>
  );
}

export function BusinessResultRow({place, evidence, details, children}) {
  const [expanded,setExpanded] = useState(false);
  const [fullDetails,setFullDetails] = useState(false);
  const f = getBusinessFields(place,evidence);
  const operation = getWhatsAppOperation(place,evidence,f);
  const website = safeWebsite(place.website);
  const query = [place.name, f.addresses[0], place.city, place.country].filter(Boolean).join(", ");
  const map = query ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query) + ((place.googlePlaceId || (place.source === "Google Places" && place.id)) ? "&query_place_id=" + encodeURIComponent(place.googlePlaceId || place.id) : "") : "";
  return <div className="lf-business-record" role="rowgroup">
    <div className="lf-business-grid lf-business-row" role="row">
      <div role="cell" data-label="Business">
        <strong>{place.name || "Business name unavailable"}</strong>
        <small>{[place.niche,place.source].filter(Boolean).join(" Â· ")}</small>
        {place.leadScore != null && <small>Score: {place.leadScore}/100</small>}
      </div>
      <div role="cell" data-label="Location">
        <strong>{[place.city,place.country].filter(Boolean).join(", ") || "Location unavailable"}</strong>
        <small>{f.addresses[0] || "Address unavailable"}</small>
        {f.addresses.length > 1 && <small>+{f.addresses.length-1} published addresses</small>}
        {map && <a href={map} target="_blank" rel="noreferrer"><MapPin size={13}/> Map search</a>}
      </div>
      <div role="cell" data-label="Phone">
        {f.phones.length ? f.phones.slice(0,2).map(n=><a href={"tel:"+n} key={n}><Phone size={13}/>{n}</a>) : <small>Phone unavailable</small>}
        {f.phones.length>2 && <small>More in details</small>}
      </div>
      <div role="cell" data-label="Email">
        <Status value={f.emails.length ? "Yes" : "No"}/>
        {f.emails.length ? f.emails.slice(0,2).map(e=><a href={"mailto:"+e} key={e}><Mail size={13}/>{e}</a>) : <small>No public email found</small>}
        {f.emails.length>2 && <small>More in details</small>}
      </div>
      <div role="cell" data-label="Website"><Status value={website ? "Yes" : "No"}/>
        {website ? <a href={website} target="_blank" rel="noopener noreferrer">{new URL(website).hostname.replace(/^www\./i, "")} <ExternalLink size={12}/></a> : <small>â€”</small>}
      </div>
      <div role="cell" data-label="WhatsApp"><Status value={f.whatsapp}/>
        {f.whatsappNumbers.length > 0 && <small><span className="lf-chip" title="Published website claim, not independently verified">{whatsappOperationLabel(operation.type)}</span></small>}
        {f.whatsappNumbers.length ? f.whatsappNumbers.slice(0,2).map(n=><div key={n} className="lf-wa-number"><span>{n}</span>{f.whatsappNumbers.length > 1 && <small>{whatsappOperationLabel(operation.contacts.find(c=>c.number===n)?.type)}</small>}<a href={"https://wa.me/"+n.slice(1)} target="_blank" rel="noreferrer">Open WhatsApp <ExternalLink size={12}/></a></div>) : <small>No published number</small>}
        {f.whatsappNumbers.length>2 && <small>More in details</small>}
      </div>
      <div role="cell" data-label="Chatbot"><Status value={f.chatbot}/>{place.chatbotName && <small>{place.chatbotName}</small>}</div>
      <div role="cell" data-label="Action" className="lf-row-actions">
        {children}
        {details && <button className="lf-details-btn" onClick={()=>{setExpanded(v=>!v);setFullDetails(false);}} aria-expanded={expanded} aria-label={expanded ? "Hide evidence" : "View evidence"} type="button">{expanded ? "Hide" : "Evidence"} {expanded ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}</button>}
      </div>
    </div>

    {expanded && <CompactEvidence
      place={place}
      evidence={evidence}
      fields={f}
      operation={operation}
      details={details}
      fullDetails={fullDetails}
      onToggleFull={()=>setFullDetails(v=>!v)}
    />}
  </div>;
}


