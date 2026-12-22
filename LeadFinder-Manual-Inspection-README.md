# Manual Website Inspection — update for bd725a2

Overlay these changed files on the current project. No credentials, dependencies, datasets or configuration secrets are included.

- New Search Leads panel, independent of background search and Google Places requests.
- Enter a business website you own or have permission to inspect; confirm authorization. Use only independently authorized sources, not restricted provider content. Static public pages only; existing robots policies, DNS pinning, redirects, size/time bounds and concurrent-host controls remain in force.
- Shows published WhatsApp contact numbers, source pages, any explicit operation claim, and known chat widget evidence. Never sends messages or claims verification of account activity, actual human operation or chatbot absence.
- The manual route requires an authenticated active user role, with 3 requests per user per 15 minutes and 20 per instance per 15 minutes (in-memory rate limits). It records inspection attempts, not Google usage. No contact results are saved to MongoDB.
- Manual feature defaults to off. To pilot it, after deployment and authorization, set MANUAL_WEBSITE_INSPECTION_ENABLED=true in Render. Keep SEARCH_WORKER_ENABLED=false, BACKGROUND_PROVIDER_APPROVED=false and WEBSITE_INSPECTION_ENABLED=false. Test one website you own or have permission to inspect. Do not submit API keys, passwords or URLs with query parameters.

From project root:
    node --test backend/tests/searchWorkflow.test.js backend/tests/websiteEvidence.test.js backend/tests/manualInspection.test.js frontend/tests/searchJobUiState.test.js
    npm --prefix frontend run build
    git diff --cached --check

30 mock/offline tests passed. Backend syntax checked. No real website requests, Google calls, WhatsApp messages or database writes were made for these tests. A local frontend build, dependency integration, production deployment, and live authorized website test are still needed. The example in tests uses synthetic contact evidence and is not a live lead.
