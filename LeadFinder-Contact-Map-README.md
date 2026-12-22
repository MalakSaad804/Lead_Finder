# Contact and map cards — update for 83855fb

Changes:
- Interactive Search Leads results present the business phone (if returned), website, published WhatsApp evidence, known widget status and a direct Google Maps link. No phone number is assumed to be WhatsApp.
- "Check authorized website" links a user-confirmed independently permitted website inspection to the selected result. The user must enter the authorized website themselves and confirm the site belongs to the business. The evidence is held in React state for the current page session only, not written to the lead or database. Unknown remains unknown. This does not automatically inspect all Google Places results.
- Optional inline official Maps Embed API preview, first result shown immediately if configured; select Show map here for another result. Standard Google Maps link works even without the embed key.
- Optional contact fields on the existing interactive text search (no extra API requests, but a higher SKU tier). The field mask for background discovery stays unchanged. The default is false.

Configuration:
- Keep SEARCH_CONTACT_FIELDS_ENABLED=false until the project owner approves provider terms, active billing and higher-tier Text Search contact field charges. If approved, set true on Render; ordinary business phone and website may then appear when supplied by Google. They are not verified WhatsApp numbers.
- For inline maps only, enable Maps Embed API on an approved billing-linked project and set a **separate browser-restricted Embed-only** VITE_GOOGLE_MAPS_EMBED_KEY in Vercel Production; restrict HTTP referrers to the production hostname and rebuild. Never put the server's GOOGLE_PLACES_API_KEY into a VITE variable. The map link is the fallback when no embed key is configured. See official documentation: https://developers.google.com/maps/documentation/embed/get-api-key and https://developers.google.com/maps/documentation/embed/embedding-map
- Keep background worker and background provider approval flags unchanged. The manual website feature uses its separate activation flag and site permission confirmation. Fully automatic WhatsApp enrichment is not enabled.
- No Google-derived contact data persistence or export has been added.

Verify from project root:
    node --test backend/tests/searchWorkflow.test.js backend/tests/websiteEvidence.test.js backend/tests/manualInspection.test.js backend/tests/googlePlacesFields.test.js frontend/tests/searchJobUiState.test.js frontend/tests/businessPresentation.test.js
    npm --prefix frontend run build

37 offline tests passed in the authoring environment. Backend syntax checked. No actual Google or website requests, WhatsApp messages, or database writes were made. The local frontend build, production deploy, approved map/embed configuration and authorized live inspection still require testing. The current update does not supply phone, contact data or keys.
