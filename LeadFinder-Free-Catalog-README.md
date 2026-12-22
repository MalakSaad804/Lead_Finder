# No Google billing: local OpenStreetMap catalog

This update defaults the Search Leads page to a separate free catalog. It does not make Google Places, public Overpass, or business website requests. Google billing and the background worker are not needed for this mode. It requires real data to be imported once. There are no fabricated leads in the ZIP.

## One-time setup (Windows, GCC region)
1. Overlay this updated full project ZIP on the existing Git working copy. Preserve the existing .git and .env.
2. Run tests and build:
   `node --test backend/tests/*.test.js frontend/tests/*.test.js`
   `npm --prefix frontend run build`
3. With backend dependencies installed and Python available, run from the repository root:
   `powershell -ExecutionPolicy Bypass -File backend/scripts/setupFreeCatalog.ps1`
   (The script downloads the openly licensed Geofabrik GCC PBF extract locally, installs the Python osmium reader, extracts matching named node/way contacts, then asks securely for the same seeded MongoDB Atlas connection URI. The raw extract is kept in ignored backend/datasets/. Use the same database malak_saad. Download may take time and needs sufficient disk/memory. No Google API key is used.)
4. If the output reports zero contacts, the data contains no matching explicit tags near the selected catalog cities. No replacement is published. A permitted independent data source with suitable coverage would then be needed.
5. Push and deploy both frontend and backend. Keep SEARCH_WORKER_ENABLED=false; do not set approval flags just to bypass restrictions. VITE_ENABLE_GOOGLE_SEARCH is false by default; enable the optional old Google UI only after billing and provider-use approval.
6. Sign in, select country/city and Real Estate or Clinics, and click Search Leads. The results display the explicitly tagged published WhatsApp number and direct Google Maps coordinate link, plus the original OpenStreetMap object link. No paid maps embed is needed. No manual inspection per business is needed.

See LeadFinder-Spec-Pending.md for the full specification assessment.

## Coverage and data rights
- OpenStreetMap contributors supply the data under ODbL: https://www.openstreetmap.org/copyright. The extract is from https://download.geofabrik.de/asia/gcc-states/. Preserve attribution and applicable ODbL obligations, including share-alike obligations when publicly using/distributing adapted databases. Do not mix restricted Google data into this catalog. Do not publish or export private personal contacts.
- The explicit `contact:whatsapp` tag supplies the number. No regular phone numbers are promoted to WhatsApp. Number availability, account activity, human operation and chatbot absence are not verified.
- The first setup script covers the five supported GCC countries (AE, SA, QA, KW, BH). It does not promise every city or a minimum number of leads. The importer also accepts GB and US scopes with separately obtained region-appropriate OSM PBF extracts converted via the included Python extractor. Real Estate/Clinics are the two reliably classifiable OSM niches used; relations and other niche tags are not processed.
- Catalog city is the nearest enabled GeoNames city within 15 km, not a verified municipal boundary. If an OSM country code is present, it must match. Otherwise country is inferred from the nearest city and may be wrong at borders. Way location is approximate.
- No public Overpass API has been integrated: public instance terms often restrict commercial recurring application traffic. The free catalog avoids this completely.
- The free search API enforces the configured existing daily lead cap atomically and a per-user request throttle. Repeated grants count toward the cap. No Google API usage is counted.
- Results are read-only in the new mode; existing Google/manual My Leads features remain separate. Save/export integration for this ODbL catalog has not been added. Old snapshots are retained intentionally; review database storage and remove inactive snapshots only after confirming active snapshot identifiers and no concurrent imports. The importer caps each snapshot at 50,000 eligible records and does not replace the active catalog on an empty/failed import.
- Data is periodically refreshed by repeating the extract/import locally with a newer downloaded extract. The setup script reuses an existing PBF until you replace it deliberately.
- No external requests or production writes were made during offline authoring tests. User must run the real download/import and frontend build. Atlas/Render/Vercel free plan limits still apply.
