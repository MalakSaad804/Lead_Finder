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

## Automatic WhatsApp & map results (latest update)

- Search Leads now defaults to **Automatic WhatsApp Lead Search**. Select the country, cities, niche and requested count, then click Search Leads. No separate website inspection click is needed for this workflow.
- The existing approved background worker discovers and qualifies businesses. On successful atomic qualification it publishes only the WhatsApp contacts observed in actual public website links, their source pages, inspection timestamp and limited static widget evidence. The ordinary Google phone field is never treated as a WhatsApp number.
- Result polling returns these same observations instantly as results qualify, with a Google Maps place link on each row. There is no extra Google or website request from result polling. A configured, separately restricted Maps Embed browser key also gives inline lazy-loaded maps.
- Contact evidence is held in bounded process memory, scoped to user + job + result, available for 30 minutes from qualification while that same server process remains live. It is not written into MongoDB or export files; re-opening an older job or restarting the server may show only its map links. A displayed snapshot reflects its inspection time, not current WhatsApp activity.
- Basic single-city map search remains available by unchecking Automatic WhatsApp Lead Search. Manual inspection is only displayed in that separate mode.
- No worker, provider, or website-permission flag has been changed by this ZIP; no network search is executed by the tests.

### Deployment/activation
1. Overlay this same source archive on the existing project; do not delete your local .env or .git. Run `node --test backend/tests/*.test.js frontend/tests/*.test.js` and `npm --prefix frontend run build`.
2. Commit and push your reviewed changes. Deploy the updated backend and frontend.
3. The previous Render logs explicitly showed Search Worker Disabled. Review/cancel old pending jobs before activating: the existing worker processes queued jobs automatically. Only if the project owner confirms Google provider terms permit this use, billing/cost approval is in place, and the website inspection is authorized, set the existing Render flags `SEARCH_WORKER_ENABLED=true`, `BACKGROUND_PROVIDER_APPROVED=true`, `WEBSITE_INSPECTION_ENABLED=true`. Do not set these flags merely to bypass provider or website restrictions. Keep all API budgets in place. Google API key and MongoDB replica set must be configured. Check admin Worker: Ready before testing.
4. Test with 10 requested leads and one authorized market/city. Result count may be lower. Google Maps link does not need a new browser key; inline maps need the separate browser key described above.
