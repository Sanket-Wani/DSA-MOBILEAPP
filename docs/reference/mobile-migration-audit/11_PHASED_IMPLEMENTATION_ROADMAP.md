# 11 — Phased Implementation Roadmap

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). **Proposal only — no phase has started and none may start without explicit approval.** No calendar estimates are given: the repository contains no velocity, team-size or capacity data to justify any. Phases are ordered strictly by dependency. IDs: BC-xx = backend change ([08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md)); R-xx / D-xx = risk / decision ([10](10_RISKS_GAPS_AND_DECISIONS.md)); mobile architecture in [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md).

## Dependency graph

```mermaid
flowchart TB
  P0["P0 Audit completion & decisions"] --> B1["Backend track: BC-14 config → BC-22 test DB → BC-01 auth → BC-03 pagination → BC-04 computed → BC-05 idempotency"]
  P0 --> P1["P1 Mobile foundation"]
  P1 --> P2["P2 Design system & navigation"]
  B1 -. "BC-01 required" .-> P3["P3 Authentication"]
  P2 --> P3 --> P4["P4 API integration foundation"]
  P4 --> P5["P5 Dashboard"] --> P6["P6 Clients/Files"] --> P7["P7 Loans & tranches"]
  P7 --> P8["P8 Collections & ledger"] --> P9["P9 Invoices & documents"] --> P10["P10 Reports & advanced"]
  P10 --> P11["P11 Security, testing, QA"] --> P12["P12 Build, release, deployment"]
  B1 -. "BC-03" .-> P6
  B1 -. "BC-04, BC-05" .-> P8
```

Backend and mobile tracks run in parallel only where the arrow allows; **P3 cannot begin until BC-01 is deployed to staging.** Read-only features may proceed against a staging backend with auth enabled; no mobile build may ever target the current open production API.

---

## Phase 0 — Audit completion and decisions
- **Objective:** Close the unknowns that change scope or security posture.
- **Scope:** Decisions D-01…D-10; verification of items marked **[U]**; backend track kickoff plan.
- **Tasks:** (1) Owner verifies production topology read-only (proxy, TLS, exposure, backups, server TZ, Python deps) — R-02, R-20. (2) Confirm repo privacy and whether `banking statements/*.pdf` are real; plan purge if so — R-03. (3) Product answers: file-journey persistence, disbursement source of truth, Telecalling, approvals, Team-role scope (D-02, D-05, D-06). (4) Choose token model D-01, exposure model D-04, distribution D-08. (5) Obtain Apple/Google/Expo accounts. (6) Stand up a **staging** environment with seeded demo data. (7) Refresh stale docs plan (R-13).
- **Dependencies:** none.
- **Deliverables:** signed-off decision log; staging environment spec; confirmed MVP scope (updates [06](06_WEB_TO_MOBILE_FEATURE_MAPPING.md)).
- **Acceptance:** every D-xx has an owner and answer; no Critical/High risk lacks a resolution plan.
- **Risks:** stakeholder delays; production findings expanding scope.
- **Must complete before proceeding:** D-01, D-02, D-04, D-10 decided; staging environment available.

## Backend track (parallel, gating) — "BT"
Not a numbered mobile phase, but prerequisites for P3+:
1. **BT-1** BC-14 (configurable DB/upload paths, env loading) + BC-22 (isolated test DB) + BC-13/BC-16 groundwork.
2. **BT-2** BC-01 (credentials, sessions, login/logout/refresh, enforced roles) **together with the web login** — one coordinated release; backup first ([09](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md) §9).
3. **BT-3** BC-03 pagination/search (additive), BC-06, BC-08, BC-18 (min-version).
4. **BT-4** BC-04 computed fields (+BC-07), BC-05 idempotency, BC-09 concurrency (optional).
5. **BT-5** BC-12 devices/push (Phase-2 features only).
- **Acceptance (each):** existing `npm test` passes on an isolated DB; web app works unchanged except the planned login; new behaviour covered by tests.

## Phase 1 — Mobile project foundation
- **Objective:** A buildable, empty, well-structured app in a **separate repo**.
- **Scope:** Expo (TypeScript strict), Expo Router skeleton, lint/format, env config (`app.config.ts`, EAS profiles), CI skeleton.
- **Tasks:** create repo per [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §3; configure `EXPO_PUBLIC_API_URL` for staging; EAS dev build; Jest + RNTL baseline; error-reporting stub.
- **Dependencies:** Phase 0 decisions (D-09 state lib); Expo account.
- **Deliverables:** running dev build on iOS + Android; CI green.
- **Acceptance:** app launches on both platforms; lint/typecheck/test pass in CI; no secrets in repo.
- **Risks:** SDK/library compatibility; native-module needs forcing dev builds.
- **Before proceeding:** dev builds installable by the team.

## Phase 2 — Design system and navigation
- **Objective:** Visual consistency with web without copying web UI.
- **Scope:** `tokens.ts` generated from `src/styles/tokens.css`; base components; tab + stack navigation; theming.
- **Tasks:** port tokens ([05](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md) §5.2, §7); build Text/Button/Card/Badge/ListItem/Sheet/EmptyState/Skeleton/Toast; touch targets ≥44/48; status colour mapping (red/yellow/green); route skeleton with placeholder screens; deep-link scheme.
- **Dependencies:** Phase 1.
- **Deliverables:** component gallery screen; navigation shell.
- **Acceptance:** tokens match the CSS values 1:1 (automated check); accessibility labels present; dark mode decision documented.
- **Risks:** drifting from the spec; over-porting dense table patterns.
- **Before proceeding:** design review sign-off.

## Phase 3 — Authentication
- **Objective:** Secure sign-in/out and session handling.
- **Scope:** login screen, token storage, refresh, logout, auth gate, role awareness.
- **Tasks:** implement against staging `POST /api/auth/login|refresh|logout` and `/api/auth/me` ([07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §5); SecureStore; clear caches on logout; optional biometric unlock; session-expiry UX.
- **Dependencies:** **BT-2 deployed to staging**; Phases 1–2.
- **Deliverables:** working auth flow; unit tests for token lifecycle.
- **Acceptance:** wrong password rejected; 401 triggers one refresh then login; logout revokes server-side; no token in logs/storage other than SecureStore; role from `/me` drives UI visibility.
- **Risks:** auth model change after D-01; refresh races.
- **Before proceeding:** security review of the auth module.

## Phase 4 — API integration foundation
- **Objective:** One reliable data layer.
- **Scope:** Axios client, Zod schemas, endpoint modules, Query setup, error model, master-data hooks, offline banner, query persistence.
- **Tasks:** implement [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §4; endpoint modules for master data, files (read), invoices (read), accounts (read); contract tests vs seeded staging/test backend; `GET /api/health` connectivity probe; min-app-version check (BC-18).
- **Dependencies:** Phase 3; BT-3 for paginated invoices/accounts.
- **Deliverables:** typed API layer + fixtures; contract-test suite.
- **Acceptance:** all read endpoints parsed through Zod; envelope drift fails tests; errors normalised to `AppError`.
- **Risks:** API shape variance ([02](02_BACKEND_API_INVENTORY.md) §0); pagination absent on lists until BT-3.
- **Before proceeding:** contract suite green against staging.

## Phase 5 — Dashboard
- **Objective:** At-a-glance status.
- **Scope:** Home screen KPIs and quick links; global search entry.
- **Tasks:** consume `GET /api/dashboard/metrics` (after BC-07 reconciliation) or composed queries; pull-to-refresh; skeletons; deep links.
- **Dependencies:** Phase 4; BC-07.
- **Deliverables:** Home tab.
- **Acceptance:** KPI values equal the web's definitions for the same staging data (documented comparison); loading/empty/error states.
- **Risks:** definition mismatch (R-05).
- **Before proceeding:** numbers reconciled with web.

## Phase 6 — Clients / Files
- **Objective:** Browse and manage loan files.
- **Scope:** files list (infinite, filters, search), detail (client + multi-bank), status change; basic create file; derived client section (no `/clients` API unless BC-10).
- **Tasks:** `useInfiniteQuery` on `/api/files`; filter sheet (status multi-select, firm, bank); detail with `file_banks`; create form (RHF+Zod) using `preview-id` and master data; status update via `PUT` **only with the full payload the API requires** (PUT is full-replace — R-15/R-16; consider BC-09 first); warning for shared-client edits (D-07).
- **Dependencies:** Phase 4; BC-08; D-05/D-07 answers; BC-05 for create.
- **Deliverables:** Files tab (read + basic write).
- **Acceptance:** list matches web counts for identical filters; create produces correct IDs (`YY-XXX-NNN`, one per bank); duplicate-tap does not create duplicates.
- **Risks:** PUT overwriting client data; status CHECK mismatch (R-09).
- **Before proceeding:** write-path review with backend owner.

## Phase 7 — Loans and tranches
- **Objective:** Disbursement tranche visibility/entry (only if D-05/D-06 confirm).
- **Scope:** tranche list per file, remaining vs sanction, add tranche; approvals inbox if retained (D-06).
- **Tasks:** `GET /api/disbursements/lookup/:fileId`, `POST /api/disbursements` with idempotency; show server error text for cap breaches; role-gated approve/reject.
- **Dependencies:** Phase 6; BC-05; BC-01 roles enforced; product decisions D-05/D-06.
- **Deliverables:** tranche screens (and approvals if in scope).
- **Acceptance:** Σ tranches ≤ sanction enforced by server; no client math beyond display; retry safe.
- **Risks:** feature has no active web UI today (R-06) — scope may be reduced to read-only.
- **Before proceeding:** product sign-off that this is the intended source of truth.

## Phase 8 — Collections and ledger
- **Objective:** Collections visibility and receipt capture.
- **Scope:** Accounts list/detail (read), receipts (`invoice_credits`), TDS rate, optionally sub-commission; ledger heads picker.
- **Tasks:** consume server-computed status/allocation (BC-04); credits CRUD with ref-code link and server warnings; commission read/payments (Phase-2 slice).
- **Dependencies:** Phase 6–7 patterns; BC-03, BC-04, BC-05.
- **Deliverables:** Accounts tab; receipts flow.
- **Acceptance:** displayed outstanding/status equal server fields; web and mobile agree on sampled invoices; no duplicate credits on retry.
- **Risks:** duplicating `receivables.ts` logic (R-05); money-creating writes.
- **Before proceeding:** reconciliation test vs web on staging data.

## Phase 9 — Invoices and documents
- **Objective:** Invoice lookup/creation and document handling.
- **Scope:** invoice list/detail/PDF (MVP part may ship earlier, after P4), create invoice (Phase 2 feature), compliance documents, commission file attach.
- **Tasks:** PDF download+share/view ([07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §8); create-invoice wizard using `POST /tax-rates/calculate` for preview and server result as final; compliance upload via document picker; cache hygiene.
- **Dependencies:** Phase 4 (read), BC-05/BC-06 (create), BC-01 (verify/delete role rules).
- **Deliverables:** Invoices tab; compliance screens.
- **Acceptance:** PDF byte-identical to web download for same invoice; created invoice numbers sequential; uploads respect 10/15 MB and PDF validity errors surfaced.
- **Risks:** invoice numbering consumption on retries (R-08); R-26 CA confirmation.
- **Before proceeding:** finance stakeholder sign-off on creation flow.

## Phase 10 — Reports and advanced features
- **Objective:** Read-only analytics and optional extras.
- **Scope:** GST/TDS reports, P&L read-only, banking views and transaction tagging (picker only), push notifications (BC-12).
- **Tasks:** report screens with firm/month/year pickers and share-as-CSV/PDF generated from API JSON; P&L summary + month drill-down; banking account cards + month list; notification registration and deep links.
- **Dependencies:** Phase 4; BT-5 for push; D-03 masking.
- **Deliverables:** Reports/Banking/Compliance entries under "More"; push (if approved).
- **Acceptance:** totals equal web report summaries for same filters; masked account numbers by default; notification tap opens the right record.
- **Risks:** large month payloads (pagination); push scope creep.
- **Before proceeding:** performance check on largest staging month.

## Phase 11 — Security, testing and QA
- **Objective:** Release-grade quality.
- **Scope:** full test suites, security review, accessibility, device matrix, performance.
- **Tasks:** Maestro E2E on critical flows; dependency/secret scan; verify cleartext blocked; SecureStore/cache wipe on logout; screen-capture protection; offline/airplane tests; large-text/dark mode; upload edge cases; penetration-style review of auth with backend owner.
- **Dependencies:** Phases 3–10 feature-complete for the release scope.
- **Deliverables:** QA report, open-defect list, security sign-off.
- **Acceptance:** no Critical/High open; E2E green on preview builds; checklist in [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §12 satisfied.
- **Risks:** late discovery of backend contract issues.
- **Before proceeding:** sign-offs from product, security, backend owners.

## Phase 12 — Build, release and deployment
- **Objective:** Controlled distribution.
- **Scope:** production EAS builds, store/internal distribution, API production readiness, monitoring.
- **Tasks:** production API verified (HTTPS, auth live, backups scheduled + restore rehearsed, proxy limits) per [09](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md); app identifiers, signing, privacy/data-safety (D-08); staged rollout; OTA policy; rollback plan; min-version gate; support runbook.
- **Dependencies:** Phase 11; BT-2…BT-4 live in production.
- **Deliverables:** released build; runbook; monitoring dashboards.
- **Acceptance:** staged rollout completes without Sev-1; rollback rehearsed; backups verified.
- **Risks:** store review delays; auth cut-over coordination with web.
- **Before proceeding (post-release):** post-release review and backlog for deferred (desktop-first) features.

---

## Notes on ordering
- Read-only MVP slices (invoice list/PDF, files list/detail, accounts read) may be released to internal testers after P4–P6 + BT-3, ahead of write-enabled features.
- Money-creating features (invoice creation, receipts, tranches) are deliberately last because they depend on BC-04/05 and product decisions D-05/D-06.
