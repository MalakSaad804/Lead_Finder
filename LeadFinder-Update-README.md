# Lead Finder update — 22 December 2026

This is an overlay for the exact LeadFinder-Source.zip supplied on this date.
It contains only changed/new source files and offline tests. It does not include
.env, credentials, dependencies, database dumps, or datasets. Copy it over the
existing project; do not delete the existing project or its configuration.

## Installed changes
- Claim-token-protected background worker, atomic result-page insert/reject accounting,
  preserved work on resume, stable selected-city order, pending-candidate recovery,
  actual partial-result progress and bounded transient provider retries.
- Disabled/unavailable-worker guard, safe API quotas and improved user account status checks.
- Search job history, reopened jobs, live polling of qualified results, result table
  with search/sort/saved filters, one-at-a-time live business details and optional evidence recheck.
- Published WhatsApp link qualification; never treats a link as proof of account activity.
  Unknown manual operation and unknown chatbot absence are explicitly unavailable.
- Admin daily request and worker status dashboard. No dollar-cost estimates.
- Exact multi-city selection, including filtered regions; default lead request 50.
- No Google-sourced business data export or persistence added; existing manual exports preserved.

## Verify on Windows before deployment

Run from the existing project root:

    node --test backend/tests/searchWorkflow.test.js
    npm --prefix frontend run build
    git status --short

7 offline tests and backend syntax checks passed in the authoring environment.
Full dependency installation, Vite build, real MongoDB transactions, API calls, live
frontend behavior and production deployment were NOT verified here. npm dependency
cache was incomplete. No external API requests or database writes were made.

## Activation / limitations

Keep SEARCH_WORKER_ENABLED=false, WEBSITE_INSPECTION_ENABLED=false, and
BACKGROUND_PROVIDER_APPROVED=false until the project owner confirms provider
permissions/billing, website inspection authorization and production readiness.
The new approval flag is deliberately false by default. Do not enable just to
demonstrate. Existing manual interactive search and manual exports remain independent.
Use the Atlas replica-set environment for controlled integration tests; standalone
MongoDB does not meet the worker's transaction requirement.

Remaining specification gaps: provider-approved qualified export, live/manual
WhatsApp operation verification, confirmed chatbot absence, enhanced bilingual
discovery and inspection/robots compliance, inspection cache, full evidence storage
and broader deduplication, admin configuration/cost controls and production acceptance
tests. Status and quota counters may conservatively count reserved requests where
cancellation or ambiguous failure prevents confirmation of actual billing.
