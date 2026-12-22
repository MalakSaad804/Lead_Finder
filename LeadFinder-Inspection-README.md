# Lead Finder — Inspection update
Apply on top of commit 4466f87. This ZIP contains changed files only; keep your existing configuration.

## Changes
- Bounded static inspection of the homepage and up to four linked contact/about/support pages.
- Conservative robots.txt and access restrictions, DNS validation and pinned public connections.
- Evidence of published WhatsApp contact links, explicit human-support or automation claims,
  and supported chat widget resources, including source page and inspection completeness.
- Optional evidence-based filters, distinct from actual WhatsApp/manual operation verification
  and confirmed chatbot absence. These latter two claims are still unavailable.
- English and Arabic discovery keywords for supported Gulf real estate and clinic markets,
  sharing the existing per-city and per-job API budgets.
- Existing Google data persistence and export restrictions remain unchanged.

## Verify (from project root)
    node --test backend/tests/searchWorkflow.test.js backend/tests/websiteEvidence.test.js
    npm --prefix frontend run build
    git status --short

20 offline tests passed in the authoring environment. No real Google requests,
website fetches, WhatsApp messages or production database writes were made.
Run the frontend build locally; full dependency installation and a live end-to-end
test of this update were not verified in the authoring environment.

## Activation
Keep SEARCH_WORKER_ENABLED, WEBSITE_INSPECTION_ENABLED and BACKGROUND_PROVIDER_APPROVED
false until owner confirms billing, provider permissions, inspection authorization
and production readiness. This update does not enable the live worker.
Static HTML evidence is incomplete for dynamically loaded widgets and does not establish
whether an account is active or operated manually. No known widget detected is not proof
that a chatbot does not exist. Existing per-user, global and job limits remain unchanged.
