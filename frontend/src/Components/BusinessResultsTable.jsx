import { Children, useEffect, useState } from "react";

const arr = v => Array.isArray(v) ? v : [];

const unique = values => [...new Set(
  values.filter(v => typeof v === "string" && v.trim())
    .map(v => v.trim())
)];

const validNumber = v => /^\+[1-9]\d{7,14}$/.test(v);

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function Link({ href, children }) {
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="break-all font-semibold text-[#071B49] underline">
      {children}
    </a>
  ) : <span>Unavailable</span>;
}

function Field({ label, children }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-slate-100 py-3 last:border-0">
      <dt className="min-w-0 break-words text-xs font-medium text-slate-500">
        {label}
      </dt>

      <dd className="min-w-0 break-words text-sm text-slate-800 [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}

function Status({ value }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
      value === "Yes"
        ? "bg-emerald-50 text-emerald-700"
        : "bg-slate-100 text-slate-600"
    }`}>
      {value}
    </span>
  );
}

function prepare(element) {
  const {
    place = {},
    evidence,
    children,
    details
  } = element.props;

  const addresses = unique([
    place.address,
    ...arr(place.businessAddresses).map(v => v?.address),
    ...arr(evidence?.businessAddresses).map(v => v?.address)
  ]);

  const phones = unique([
    place.phone,
    ...arr(place.businessPhones).map(v => v?.number),
    ...arr(evidence?.businessPhones).map(v => v?.number)
  ]);

  const emails = unique([
    place.email,
    evidence?.email,
    ...arr(place.businessEmails).map(v =>
      typeof v === "string" ? v : v?.email
    ),
    ...arr(evidence?.businessEmails).map(v =>
      typeof v === "string" ? v : v?.email
    )
  ]).filter(v => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v));

  const whatsapp = unique([
    ...arr(place.whatsappContacts).map(v => v?.number),
    ...arr(evidence?.contacts).map(v => v?.number),
    ...arr(evidence?.whatsappContacts).map(v => v?.number),
    place.whatsappFound === true ? place.whatsappNumber : null,
    evidence?.whatsappFound === true ? evidence.whatsappNumber : null
  ]).filter(validNumber);

  const complete = evidence
    ? evidence.complete === true
    : place.inspectionStatus === "Completed";

  const found = evidence?.whatsappFound ?? place.whatsappFound;

  const whatsappStatus = whatsapp.length
    ? "Yes"
    : complete && found === false ? "No" : "Unknown";

  const chatbot = evidence?.chatbotFound ?? place.chatbotFound;

  const widgetStatus = evidence?.widgetStatus ||
    evidence?.chatWidgetStatus || place.chatWidgetStatus;

  const query = unique([
    place.name, addresses[0], place.city, place.country
  ]).join(", ");

  const params = new URLSearchParams({ api: "1", query });

  if (place.googlePlaceId) {
    params.set("query_place_id", place.googlePlaceId);
  }

  return {
    key: element.key,
    place,
    addresses,
    emails,
    phones,
    whatsapp,
    whatsappStatus,
    chatbot,
    widgetStatus,
    complete,
    chatbotName: evidence?.chatbotName || place.chatbotName,
    map: query
      ? "https://www.google.com/maps/search/?" + params
      : null,
    actions: children,
    details
  };
}

function BusinessCard({ b }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

      <header className="border-b border-slate-100 bg-slate-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">
            {b.place.niche}
          </span>
          <Status value={b.whatsappStatus}/>
        </div>

        <h3 className="mt-3 break-words text-lg font-semibold text-[#071B49] [overflow-wrap:anywhere]">
          {b.place.name || "Business name unavailable"}
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          {b.place.source}
        </p>
      </header>

      <dl className="min-w-0 p-5">

        <Field label="Country">
          {b.place.country || "Unavailable"}
        </Field>

        <Field label="City">
          {b.place.city || "Unavailable"}
          {b.place.source === "Web Search" &&
            b.place.locationEvidenceStatus !== "city_evidence_found" && (
              <p className="text-xs text-slate-500">Unconfirmed location</p>
            )}
        </Field>

        <Field label="Business Address">
          {b.addresses[0] || "Unavailable"}
        </Field>

        <Field label="Email Address">
          {b.emails.length ? b.emails.map(v => (
            <a key={v} href={"mailto:" + v}
              className="block break-all text-[#071B49] underline">
              {v}
            </a>
          )) : "Unavailable"}
        </Field>

        <Field label="Phone Number">
          {b.phones.length ? b.phones.slice(0, 2).map(v => (
            <div key={v}>{v}</div>
          )) : "Unavailable"}

          {b.phones.length > 2 && (
            <button type="button"
              onClick={() => setExpanded(true)}
              className="text-xs underline">
              +{b.phones.length - 2} more
            </button>
          )}
        </Field>

        <Field label="Website">
          <Link href={safeUrl(b.place.website)}>Visit Website</Link>
        </Field>

        <Field label="WhatsApp Available">
          <Status value={b.whatsappStatus}/>
        </Field>

        <Field label="WhatsApp Number">
          {b.whatsapp.length
            ? b.whatsapp.map(v => <div key={v}>{v}</div>)
            : "Not available"}
        </Field>

        <Field label="WhatsApp Link">
          {b.whatsapp.length ? b.whatsapp.map(v => (
            <div key={v}>
              <Link href={"https://wa.me/" + v.slice(1)}>
                Open WhatsApp
              </Link>
            </div>
          )) : "—"}
        </Field>

        <Field label="Chatbot">
          <Status value={b.chatbot === true ? "Yes" : "Unknown"}/>
          {b.chatbotName && <p className="mt-1">{b.chatbotName}</p>}
          {b.chatbot !== true &&
            b.widgetStatus === "not_detected_static" && (
              <p className="mt-1 text-xs text-slate-500">
                No widget detected in static HTML
              </p>
            )}
        </Field>

        <Field label="Lead Score">
          {b.place.leadScore != null
            ? b.place.leadScore + "/100" : "Unavailable"}
        </Field>

        <Field label="Location">
          <Link href={b.map}>View Google Maps</Link>
        </Field>

      </dl>

      <div className="min-w-0 border-t border-slate-200 p-5">
        {b.actions}

        <button type="button"
          onClick={() => setExpanded(v => !v)}
          className="mt-3 text-sm font-semibold text-[#071B49] underline">
          {expanded ? "Hide Details" : "View Evidence"}
        </button>

        {expanded && (
          <div className="mt-4 min-w-0 break-words [overflow-wrap:anywhere]">
            {b.details}
          </div>
        )}
      </div>

    </article>
  );
}

export function BusinessResultRow() {
  return null;
}

export default function BusinessResultsTable({ children, criteria }) {
  const [status, setStatus] = useState(criteria?.whatsapp || "All");
  const [address, setAddress] = useState(Boolean(criteria?.address));
  const [email, setEmail] = useState(Boolean(criteria?.email));
  const [noWidget, setNoWidget] = useState(Boolean(criteria?.noWidget));
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!criteria) return;

    setStatus(criteria.whatsapp || "All");
    setAddress(Boolean(criteria.address));
    setEmail(Boolean(criteria.email));
    setNoWidget(Boolean(criteria.noWidget));

  }, [
    criteria?.whatsapp,
    criteria?.address,
    criteria?.email,
    criteria?.noWidget
  ]);

  const all = Children.toArray(children)
    .filter(item => item?.props?.place)
    .map(prepare);

  const businesses = all.filter(b =>
    (status === "All" || b.whatsappStatus === status) &&
    (!address || b.addresses.length > 0) &&
    (!email || b.emails.length > 0) &&
    (!noWidget || (
      b.complete &&
      b.widgetStatus === "not_detected_static" &&
      b.chatbot !== true
    )) &&
    [
      b.place.name,
      b.place.city,
      ...b.emails,
      ...b.phones
    ].join(" ").toLowerCase().includes(query.toLowerCase())
  );

  const reset = () => {
    setStatus("All");
    setAddress(false);
    setEmail(false);
    setNoWidget(false);
    setQuery("");
  };

  if (!all.length) return null;

  return (
    <section className="w-full min-w-0 max-w-full space-y-5">

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search business or contact..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm"
          />

          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
          >
            <option value="All">All Businesses</option>
            <option value="Yes">WhatsApp: Yes</option>
            <option value="No">WhatsApp: No</option>
            <option value="Unknown">WhatsApp: Unknown</option>
          </select>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={address}
              onChange={e => setAddress(e.target.checked)}
              className="accent-[#071B49]"/>
            Address available
          </label>

          <button type="button" onClick={reset}
            className="rounded-lg border px-4 py-2 text-sm">
            Reset
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Showing {businesses.length} of {all.length} businesses.
          No means no published WhatsApp number was detected.
        </p>
      </div>

      {businesses.length ? (
        <div className="grid w-full min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          {businesses.map(b => (
            <BusinessCard key={b.key} b={b}/>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h3 className="font-semibold text-[#071B49]">
            No matching businesses
          </h3>

          <button type="button" onClick={reset}
            className="mt-3 text-sm text-[#071B49] underline">
            Show all discovered businesses
          </button>
        </div>
      )}
    </section>
  );
}
