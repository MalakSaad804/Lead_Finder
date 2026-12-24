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

  return (
    <div className="min-w-0 space-y-4 text-sm leading-relaxed text-slate-700">

      {showName && (
        <h3 className="break-words text-xl font-semibold tracking-tight text-[#071B49]">
          {place.name || "Unavailable"}
        </h3>
      )}

      {/* Business Address */}
      <Section title="Business Address">

        {businessAddresses.length > 0 ? (
          businessAddresses.map((item, index) => (
            <div
              key={`${item.address}-${index}`}
              className="rounded-xl bg-slate-50/80 p-3"
            >
              <p className="break-words font-medium">
                {item.address}
              </p>

              <SourceLink url={item.pageUrl} />
            </div>
          ))
        ) : (
          <p>Exact address unavailable</p>
        )}

        {businessAddresses.length > 1 && (
          <p className="text-xs">
            Multiple published addresses found.
            The correct branch is not verified.
          </p>
        )}

        <p>
          {[place.city, place.country]
            .filter(Boolean)
            .join(", ")}
        </p>

      </Section>

      {/* Business Phone */}
      <Section title="Business Phone">

        {businessPhones.length > 0 ? (
          businessPhones.map((item, index) => {
            const number = String(
              item.number || ""
            );

            const validNumber =
              /^\+[1-9]\d{7,14}$/.test(number);

            return (
              <div
                key={`${number}-${index}`}
                className="rounded-xl bg-slate-50/80 p-3"
              >
                <p className="text-base font-bold text-[#071B49]">
                  {number}
                </p>

                {validNumber && (
                  <a
                    href={`tel:${number}`}
                    className="mt-2 inline-block rounded-lg border border-[#071B49] px-3 py-2 font-semibold text-[#071B49]"
                  >
                    Call Business
                  </a>
                )}

                <SourceLink url={item.pageUrl} />

                <p className="mt-1 text-xs">
                  Published number. Not independently
                  verified.
                </p>
              </div>
            );
          })
        ) : (
          <p>Unavailable</p>
        )}

      </Section>

      {/* Business Website */}
      <Section title="Business Website">

        {businessWebsite ? (
          <a
            href={businessWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all text-[#071B49] underline"
          >
            {businessWebsite}
          </a>
        ) : (
          <p>Unavailable</p>
        )}

      </Section>

      {/* WhatsApp Contacts */}
      <Section title="WhatsApp Number">

        {contacts.length > 0 ? (
          contacts.map((contact, index) => {
            const number = String(
              contact.number || ""
            );

            const validNumber =
              /^\+[1-9]\d{7,14}$/.test(number);

            return (
              <div
                key={`${number}-${index}`}
                className="space-y-2 rounded-xl bg-slate-50/80 p-3"
              >
                <p className="text-lg font-bold text-[#071B49]">
                  {number}
                </p>

                {validNumber && (
                  <a
                    href={`https://wa.me/${number.slice(1)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-lg bg-[#071B49] px-4 py-2 font-semibold text-white"
                  >
                    Open WhatsApp
                  </a>
                )}

                <SourceLink url={contact.pageUrl} />

                <p className="text-xs">
                  Published contact. Account activity
                  is not verified.
                </p>
              </div>
            );
          })
        ) : (
          <p>
            {inspected
              ? "Not detected on inspected pages"
              : "Unknown - website not inspected"}
          </p>
        )}

      </Section>

      {/* Chatbot Status */}
      <Section title="Chatbot Status">

        <span className="inline-block rounded-full bg-[#071B49]/5 px-3 py-1 text-xs font-semibold text-[#071B49]">
          {chatbotStatus}
        </span>

        {(evidence?.chatbotName ||
          place.chatbotName) && (
          <p>
            <strong>Chatbot: </strong>

            {evidence?.chatbotName ||
              place.chatbotName}
          </p>
        )}

        <p>
          <strong className="text-[#071B49]">
            Chat Widget:{" "}
          </strong>

          {formatWidgetStatus(widgetStatus)}
        </p>

      </Section>

      {/* Lead Score */}
      {place.leadScore != null && (
        <Section title="Lead Score">

          <div className="flex items-center justify-between">
            <p className="text-xl font-bold text-[#071B49]">
              {place.leadScore}/100
            </p>

            <span className="rounded-lg bg-[#071B49] px-3 py-1 font-semibold text-white">
              {place.leadCategory || "Unknown"}
            </span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full border border-[#071B49]"
            role="progressbar"
            aria-label="Lead score"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={
              Math.max(
                0,
                Math.min(
                  100,
                  Number(place.leadScore) || 0
                )
              )
            }
          >
            <div
              className="h-full rounded-full bg-[#071B49]"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(
                    100,
                    Number(place.leadScore) || 0
                  )
                )}%`,
              }}
            />
          </div>

        </Section>
      )}

      {/* Inspection Status */}
      <Section title="Inspection Status">

        <span className="inline-block rounded-full bg-[#071B49]/5 px-3 py-1 text-xs font-semibold text-[#071B49]">
          {inspectionStatus}
        </span>

        {inspectionError && (
          <div className="rounded-lg border border-[#071B49] p-3">
            <p className="font-bold text-[#071B49]">
              Inspection Issue
            </p>

            <p className="mt-1 break-words">
              {String(inspectionError)}
            </p>
          </div>
        )}

        {inspectedAt && (
          <p className="text-xs">
            Last inspected:{" "}

            {new Date(
              inspectedAt
            ).toLocaleString()}
          </p>
        )}

        {inspected && (
          <p className="text-xs">
            Business identity, contact ownership and
            WhatsApp activity are not independently
            verified.
          </p>
        )}

        {onInspect && (
          <button
            type="button"
            onClick={onInspect}
            className="rounded-lg border border-[#071B49] px-4 py-2 font-semibold text-[#071B49]"
          >
            {inspected
              ? "Reinspect Authorized Website"
              : "Check Authorized Website"}
          </button>
        )}

      </Section>

      {/* Google Maps Location */}
      <Section title="Google Maps Location">

        <p className="break-words">
          {locationQuery ||
            "Location unavailable"}
        </p>

        {hasCoordinates && (
          <div className="space-y-1 rounded-xl bg-slate-50/80 p-3">
            <p>
              <strong>Latitude: </strong>
              {latitude}
            </p>

            <p>
              <strong>Longitude: </strong>
              {longitude}
            </p>

            <SourceLink url={place.locationSource} />

            <p className="text-xs">
              Published coordinates. Not independently
              verified.
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">

          {mapLink && (
            <a
              href={mapLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-[#071B49] px-4 py-2 font-semibold text-white"
            >
              View Google Maps
            </a>
          )}

          {embedUrl && onToggleMap && (
            <button
              type="button"
              aria-expanded={Boolean(showMap)}
              onClick={onToggleMap}
              className="rounded-lg border border-[#071B49] px-4 py-2 font-semibold text-[#071B49]"
            >
              {showMap
                ? "Hide Map"
                : "Show Map"}
            </button>
          )}

        </div>

        {embedUrl && showMap && (
          <iframe
            title={`Google Map: ${
              place.name || "Business"
            }`}
            src={embedUrl}
            loading="lazy"
            width="100%"
            height="240"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="rounded-lg border border-[#071B49]/20"
          />
        )}

        {!embedUrl && mapLink && (
          <p className="text-xs">
            View the business location directly
            in Google Maps.
          </p>
        )}

        {mapLink && (
          <p className="text-xs">
            Exact business location is not
            independently verified.
          </p>
        )}

      </Section>

    </div>
  );
}
