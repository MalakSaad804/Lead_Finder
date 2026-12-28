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

export function BusinessResultRow({place, evidence, details, children}) {
  const [expanded,setExpanded] = useState(false);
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
        {details && <button className="lf-details-btn" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} type="button">{expanded ? "Hide details" : "View evidence"} {expanded ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}</button>}
      </div>
    </div>
    {expanded && <div className="lf-evidence">{details}
      {operation.contacts.some(c=>c.evidence.length>0) && <div className="mt-3">
        <strong>WhatsApp operation evidence</strong>

        {operation.contacts.filter(c=>c.evidence.length>0).map(c=>
          <div key={c.number} className="mt-2">
            <small>{c.number} ? {whatsappOperationLabel(c.type)}</small>

            {c.evidence.map((item,i)=>
              <p key={i} className="lf-muted">
                {item.excerpt && <span>{item.excerpt} ? </span>}
                <a href={item.url} target="_blank" rel="noopener noreferrer">
                  Evidence page
                </a>
              </p>
            )}
          </div>
        )}

        <p className="lf-muted">
          A published claim does not prove actual human or automated operation.
        </p>
      </div>}
      <p className="lf-muted">Published contact details, identity and map location are not independently verified.</p></div>}
  </div>;
}


