# Final Build Spec v2 — current status and pending work

Basis: the supplied 18-page CodeCelix Lead Finder Final Build Spec v2, current MERN source (deployed commit 7828850 plus this local free catalog update), and reported deployment logs. Offline tests pass; these are not a production acceptance test or a golden-set accuracy measurement. The spec's primary paid API and legal review are distinct from customer-facing app payments (which are out of scope).

| ID | Status | Remaining work |
|---|---|---|
| FR-01 | Implemented in code | Full 28-combination matrix and foreign-city test against deployment. |
| FR-02 | Implemented in code | GeoNames 4,492 city catalog already seeded; complete urban district coverage and independent completeness QA pending. |
| FR-03 | Partial | Current 10–200 UI/request count, 200 daily cap configurable; spec contains 1–200 vs 10–200 conflict, 500/day assumption; confirm desired cap and test concurrent quota in Atlas. Free mode now counts granted results atomically. |
| FR-04 | Partial | Google pipeline requires actual published WhatsApp links. Free mode requires explicit OSM WhatsApp tag and never guesses from phone. Import real coverage; tags are not equivalent to business-confirmed website evidence. |
| FR-05 | Partial | Google worker target/partial/retry/cancel exists but disabled; free mode returns bounded matching result count and shortfall. Free mode does not yet run persisted asynchronous jobs. |
| FR-06 | Partial | Free result shows name, niche, nearby city, listed website/address if supplied, WhatsApp, map and original source. Independent website health, published claim evidence, email/phone, type, confidence, checked-at inspection, chatbot vendor, and hot lead classification not fully delivered. Unknown remains unknown. |
| FR-07 | Partial | Google per-job Place ID dedup; free response groups by published WhatsApp. Cross-provider/domain dedup and exclusion of previously exported free results pending. |
| FR-08 | Partial | Google progress polling, cancellation, resume and bounded retry exist; SSE contract, live browser crash test, free jobs/history/events pending. |
| FR-09 | Partial | Existing manual My Leads CSV/XLSX and history; full qualified/OSM export with source license/provenance, all columns, injection safety QA and exported suppression pending. |
| FR-10 | Partial | Google search job history/retry exists; free search history, rerun completed jobs, estimate from real previous yield pending. |
| FR-11 | Pending | Four feedback actions, persistence, reviewer/admin workflow. |
| FR-12 | Implemented in code | JWT email/password and role enforcement; production coverage for authorization, inactive users, quota. Google auth optional. |
| FR-13 | Partial | Admin market toggles and basic usage/caps exist; editable keyword packs, widget signatures, limits and actual cost dashboard pending. |
| FR-14 | Pending | 30-day lawful inspection cache, refresh/expiry and invalidation; short-lived Google result evidence is not this. |
| FR-15 | Implemented partially | English/Arabic Gulf variants in Google worker source, tests pass; live authorized provider and expanded admin-editable packs/grid subdivision pending. OSM catalog uses mapped feature tags rather than search keywords. |

## Additional pending requirements (spec sections 3–9)

1. Discovery: legal approval before Google automated use/export; actual provider/billing decision; authorized alternative discovery adapters for UK Companies House/CQC, US NPI, appropriate licensed B2B/SaaS providers and Gulf regulators; city district/grid search; provider interface, cost limits and fallback/circuit breakers. The free OSM catalog covers real estate and clinics only and requires a one-time actual data import.
2. Inspection: permitted website-check pipeline for free/independent data; static link extraction exists; improve allowed plugin data attributes and explicit context, E.164 normalization, parked/social website detection, complete vendor signatures, mobile/desktop isolated dynamic render, generic widget checks, immutable timestamped evidence/screenshots, confidence and tri-state evidence. Do not interpret absence of evidence as verified manual operation/no chatbot; do not send messages or use unofficial WhatsApp registration checks. Any relaxed “probable” mode needs review and should not claim an ordinary phone is a WhatsApp account.
3. Results and jobs: full spec output columns, evidence drawer, sorting/filtering across all fields, true historical estimate, durable progress/events, idempotency, recovery and backpressure, persistent free search jobs, save/export/license attribution+feedback, suppression on previously exported data.
4. Admin/observability: database-managed multilingual keyword/signature packs; quotas/config editor, per-provider cost dashboard, structured logs/event tracing, alerts, monitoring, queue/dead-letter metrics and SLO measurement.
5. Compliance/security: terms/permissions review, ODbL attribution/share-alike review before distributing the catalog, personal-data access/retention/deletion/suppression workflow, audit logs, encryption verification, isolated inspection resources and SSRF/redirect tests, formula-injection export tests. Outreach, CRM sync and customer billing are out of v1 scope.
6. Architecture: actual code is React/Vite + Express + MongoDB, not spec's Next/FastAPI/PostgreSQL/Redis/Celery/S3. Confirm team accepts the MERN architecture; otherwise migration/worker/evidence storage/CI/monitoring are outstanding.
7. QA/release: offline regression tests (45 at this update) and existing deployment logs do not establish the 40-fixture detection lab, 100-business authorized golden set, precision/recall targets, 20-parallel-job load tests, end-to-end provider/mock contracts, chaos/restart validation, measured latency/yield targets, or CSV/XLSX all-column acceptance. Complete UAE/Gulf pilot first, then expand UK/USA. Do not label the product complete until acceptance passes.

## Next action for the no-Google-billing path
Install the free catalog changes, run tests/build, import a legitimate OSM GCC snapshot once, deploy and verify actual matches. Keep Google/background automation disabled until provider permission and billing are confirmed. Result count can be zero; never invent a WhatsApp number.
