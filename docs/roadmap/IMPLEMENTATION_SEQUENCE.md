# DSA-Mobile — Implementation Sequence (Authoritative)

> **Status:** Authoritative. Supersedes `docs/reference/mobile-migration-audit/15_FINAL_IMPLEMENTATION_SEQUENCE.md` for ordering and unit definitions. Read with [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md).
> **Last updated:** 2026-11-26

## How to read this document

- Units are executed **strictly in the order listed**, one at a time. A unit's status is tracked in [IMPLEMENTATION_STATUS.md](../progress/IMPLEMENTATION_STATUS.md).
- A unit may start only when **every prerequisite is met**, the previous unit is **Approved**, and the owner has **explicitly instructed** that this unit start.
- The **Acceptance criteria** below are the *baseline* taken from the audit. Each unit's own plan (`docs/modules/<UNIT>/`) must carry them forward in full and may add detail; it may not drop or weaken a baseline criterion without owner approval.
- **Testing** and **Verification** requirements refer to the standards in [TESTING_AND_VERIFICATION.md](../development/TESTING_AND_VERIFICATION.md). *Testing* = automated and executed checks. *Verification* = manual / human confirmation against the real behaviour.
- Every unit passes the same two mandatory gates from [MODULE_DEVELOPMENT_PROCESS.md](../development/MODULE_DEVELOPMENT_PROCESS.md): **Gate A — Plan Approval** (before any implementation) and **Gate B — Completion Approval** (after the completion report). Units below list any **additional sign-offs** required at Gate B.
- Completion is defined by [DEFINITION_OF_DONE.md](../development/DEFINITION_OF_DONE.md).
- "Analysis" for non-code units (P0, BT-n) means investigation and documentation only.

## Owner directive (2026-11-26) — overrides the points above where they conflict

- **Foundation = F1 + F2 + F3, one phase.** It is executed without approval pauses between tasks and has one completion report. After it is completed and verified, work **stops**; the owner reviews it and then instructs the start of MOD-TC analysis.
- **P0 and BT-1 do not gate the foundation.** Unresolved decisions that the foundation does not need are **Deferred** with a resolution phase ([roadmap §7.2](IMPLEMENTATION_ROADMAP.md)) and do not block development.
- **MOD-TC (Telecalling) is the first feature module.** Its analysis and planning do not wait for authentication.
- **From MOD-TC onward**, the full lifecycle and both gates apply to every unit.
- The order of the remaining units (BT-1, BT-2, S1, S2, BT-3, MOD-01…) is the dependency order in the roadmap; they are started when MOD-TC's plan or the authenticated modules need them, each under its own lifecycle.

## Sequence overview

| # | Unit | Category |
|---|---|---|
| 1 | F1 Mobile project foundation | Project foundation — **executed now** |
| 2 | F2 Design system & navigation | Project foundation — **executed now** |
| 3 | F3 Foundation infrastructure (API client, state, secure storage, errors/loading) | Project foundation — **executed now** |
| 4 | MOD-TC Telecalling | Feature module — **first module, next after the foundation** |
| — | P0 Decisions & environments | Not a gate for the foundation; remaining items tracked as Deferred in the roadmap §7 |
| — | BT-1 Config, isolated test DB, staging | Backend prerequisite — when live-API work needs it |
| — | BT-2 Authentication, credentials, web login | Backend prerequisite — A9 approved; needed for authenticated modules |
| — | S1 Authentication (mobile) | Shared infrastructure — needs BT-2 on staging |
| — | S2 API endpoint modules, schemas, fixtures, contract tests | Shared infrastructure |
| — | BT-3 Invoice pagination/search | Backend prerequisite — gates MOD-03 only |
| 9 | MOD-01 Files (read) | Feature module |
| 10 | MOD-02 Home | Feature module |
| 11 | MOD-03 Invoices — list & detail | Feature module |
| 12 | MOD-04 Invoice PDF | Feature module |
| 13 | MOD-05 Invoice receipts (read) | Feature module |
| 14 | MOD-06 About / app info | Feature module |
| 15 | INT-1 MVP integration verification | Integration |
| 16 | T1 MVP hardening, security, QA | Testing |
| 17 | R1 MVP internal release | Release |
| 18+ | X-nn Post-MVP modules | Not scheduled |

---

# PART A — PROJECT FOUNDATION

## 1. P0 — Decisions & environments

**Objective:** Remove the blocking unknowns so that no later unit has to guess.

**Status under the owner directive (2026-11-26):** **not a gate for the foundation.** Decisions A9, A16, Telecalling and repository identity are settled; every other open item is recorded as **Deferred** with a resolution phase in [roadmap §7.2](IMPLEMENTATION_ROADMAP.md). The checklist items below remain the work of P0 *as and when they are needed* (accounts before EAS cloud builds, staging before BT-1, etc.).

**Prerequisites:** none.

**Scope:**
- Resolve every open decision in [IMPLEMENTATION_ROADMAP.md §7](IMPLEMENTATION_ROADMAP.md).
- Walk through [16_IMPLEMENTATION_READINESS_CHECKLIST.md](../reference/mobile-migration-audit/16_IMPLEMENTATION_READINESS_CHECKLIST.md) sections 1–6; each item is ticked or consciously waived by the owner.
- Record outcomes in a decision log (`docs/modules/P0/DECISION_LOG.md`).
- Owner-side actions the repo cannot do: read-only verification of production topology, repo-privacy and committed-PDF assessment, Apple/Google/Expo accounts, choose error-reporting tool, name the TDS-rule owner, define staging spec.

**Deliverables:** signed decision log; staging environment spec; completed or waived readiness checklist; confirmed MVP scope.

**Acceptance criteria:**
- Every checklist item in 16 §1–§3 is ticked or explicitly waived, with the owner's name and date.
- Every D-xx has an owner and an answer.
- No Critical/High risk lacks a resolution plan.

**Testing requirements:** None (no code). Documents must be internally consistent with the roadmap.

**Verification requirements:** Owner reviews each decision against the audit's risks (R-01…R-30). Items depending on external parties (infra owner, finance owner) are confirmed by those parties in writing.

**Approval gate:** Gate A (decision-gathering plan) and Gate B. **Gate B approval is what authorises BT-1 and F1 to be scheduled.** Nothing is created in this repo before then.

## 2. BT-1 — Config, isolated test DB, staging *(DSA-Web repository / infrastructure)*

**Objective:** Make the backend safely testable and provide a safe target for mobile builds.

**Prerequisites:** P0 Approved.

**Scope:** BC-A3 (env loading, configurable `DSA_DB_PATH` and upload roots, cwd-independent); BC-A4 (isolated test DB so `npm test` no longer seeds `data/dsa.db`); BC-A6 (staging server with seeded demo data only, domain + TLS).

**Deliverables:** backend changes in DSA-Web; staging environment; backup + restore rehearsal record.

**Acceptance criteria:**
- `npm test` passes on a throw-away database.
- Staging runs from any working directory.
- Production DB untouched.
- Staging contains seeded demo data only (no production data).
- Backup and restore rehearsal completed.

**Testing requirements:** Existing backend test suite passes on an isolated DB; new config behaviour covered by tests.

**Verification requirements:** Manual confirmation that staging serves the API over TLS; confirmation that production data and files were not read or modified.

**Approval gate:** Gate A, Gate B. Executed under the DSA-Web repository's own change controls; this repo only records status and evidence. Claude does not modify the DSA-Web repo unless explicitly instructed in that repo's session.

## 3. F1 — Mobile project foundation

**Objective:** A buildable, empty, well-structured Expo app **in this repository**.

**Prerequisites:** owner authorisation (given 2026-11-26). P0, BT-1, a staging URL and an Expo account are **not** required to build the foundation locally; they are required before EAS cloud builds or any live-API work. The chosen Expo SDK is checked for the `expo-file-system`, `expo-secure-store`, `expo-sharing` APIs the audit assumes (audit C14).

**Scope:** Expo (managed, development-client ready, pinned SDK), TypeScript `strict`, ESLint/Prettier, Expo Router skeleton, `app.config.ts`, `eas.json` with `development` / `preview` / `production` profiles, Jest + RNTL baseline, CI skeleton with secret scan, vendor-neutral error-reporting abstraction (no vendor SDK; A18 deferred), README.

**This is the first unit allowed to create the Expo project or install packages.** F1, F2 and F3 are executed as one foundation phase (owner directive).

**Deliverables:** running dev builds; green CI; README (setup, environment variables, "no production data in dev" rule).

**Acceptance criteria** (from audit 16 §7):
1. CI blocks merge on typecheck, lint and tests.
2. SDK pinned; `app.config.ts` + `eas.json` define the three profiles; **no production URL in non-production profiles**.
3. Dev builds install and launch on at least one iOS and one Android device/emulator to a placeholder screen.
4. `EXPO_PUBLIC_API_URL` read from config; active environment label shown in non-production builds.
5. Expo Router skeleton with tabs Home · Files · Invoices · More and an auth route group (placeholders only). *(Changed by the owner on 2026-11-26: the tab bar is now Home · Telecalling; the other placeholder tabs are removed and return with their modules.)*
6. Jest + RNTL run with at least one passing test; secret-scan job present.
7. README documents setup, environment variables and the "no production data in dev" rule.
8. No feature code, no auth implementation, no API calls beyond an optional `/api/health` probe.

**Testing requirements:** typecheck, lint, unit test baseline executed locally and in CI.

**Verification requirements:** Manual launch on iOS and Android with evidence; confirm no secrets committed; confirm environment label.

**Approval gate:** none between foundation tasks (owner directive). One completion report for F1–F3; the owner reviews it before MOD-TC analysis begins. Items that require a device, an Expo account or a CI host (acceptance 1 as a live run, 3) are reported as **Not verified** if they could not be executed.

## 4. F2 — Design system & navigation

**Objective:** Visual consistency with the web app without copying web screens.

**Prerequisites:** F1 (same phase).

**Scope:** `tokens.ts` ported 1:1 from the web repo's `src/styles/tokens.css` (the web repo is not in this workspace; if `tokens.css` is not available, tokens are derived from the audit's design-system notes and the parity check is recorded as **Not verified** and deferred); token-parity test; base components (Text, Button, Card, Badge, ListItem, Sheet, EmptyState, Skeleton, Toast); tab/stack shell; theme; deep-link scheme (`dsa://files/<id>`, `dsa://invoices/<id>`); placeholder screens for Home/Files/Invoices/More; font and icon decisions; touch targets ≥44/48; accessibility labels; red/yellow/green status mapping.

**Deliverables:** component gallery route *(removed by the owner on 2026-11-26)*; navigation shell.

**Acceptance criteria:**
- Parity test is green (token values match the CSS 1:1).
- Screens usable at small phone widths and large text.
- Empty, loading and error components exist.
- Accessibility labels present; dark-mode decision documented.

**Testing requirements:** token-parity (automated), component tests for each base component, navigation tests.

**Verification requirements:** Manual review of the gallery on iOS and Android, small phone and large-text settings.

**Approval gate:** none between foundation tasks (owner directive); covered by the single foundation completion report. Design review sign-off is requested at that review.

## 4a. F3 — Foundation infrastructure

**Objective:** The generic plumbing every module needs, built **without any business endpoint, login flow or screen**.

**Prerequisites:** F2 (same phase).

**Scope:**
- **API client:** Axios instance from config (`EXPO_PUBLIC_API_URL`), default timeout 15 s (audit 07 §4), request/response interceptor *hooks* (auth-token provider and 401 handler are injectable and unset until S1), `AppError` normalisation (`{error}`/`{errors}`, generic 5xx text, 409/422 bodies preserved), HTTPS enforcement outside development.
- **State:** TanStack Query client and provider; minimal Zustand store (session shell, selected firm, UI prefs only).
- **Secure storage:** typed wrapper over `expo-secure-store` (never AsyncStorage) with a `wipeAll` used by future logout.
- **Environment:** typed config module for `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_ENV`; environment label in non-production builds.
- **Errors / loading:** error boundary, `reporter` abstraction with PII/token scrubbing and a console/no-op implementation, loading/empty/error/offline UI conventions.
- **Tooling:** ESLint, Prettier, Jest + jest-expo + RNTL, CI workflow skeleton including a secret scan.

**Not in scope:** login screens, token refresh logic, any endpoint module or Zod schema for business data (S1/S2), push notifications (A16), biometrics, file upload, any business screen.

**Deliverables:** the infrastructure above, tests, README, foundation completion report.

**Acceptance criteria:** typecheck, lint and tests pass; AppError mapping covered by tests; secure-storage wrapper never touches AsyncStorage (tested); config rejects non-HTTPS URLs outside development (tested); Expo bundles for Android and iOS.

**Testing requirements:** unit tests for errors, config, storage wrapper, reporter scrubbing, API client (mocked adapter); component tests for UI states; navigation smoke test.

**Verification requirements:** run bundling for both platforms; device launch if a device/emulator is available, otherwise **Not verified**.

**Approval gate:** as F1/F2 (single foundation report).

---

# PART B — BACKEND PREREQUISITES *(continued)*

## 5. BT-2 — Authentication, credentials, web login *(DSA-Web repository)*

**Objective:** Close the open-API risk (R-01) and give mobile a token API.

**Prerequisites:** BT-1 Approved; D-01 / A9 **approved 2026-11-26** (opaque tokens, `sessions` table, scrypt, rate limit, revocation); D-02 and D-10 decided in P0; verified backup taken.

**To be finalised in this unit's planning (not yet decided):** access and refresh token lifetimes, refresh rotation details, session/device management and revocation UX, rate-limit thresholds, bootstrap details. **Must be handled in the plan:** `server/db.ts` currently drops `users.password_hash` on every boot; that behaviour must be removed or replaced (audit 03 §1).

**Scope:** BC-A1 (sessions table; `POST /api/auth/login|refresh|logout`; token-verifying `authMiddleware`; enforced `requireSuperadmin`; login/logout audit events; login rate limit); BC-A2 (credential column, Superadmin set/reset-password endpoint, first-run bootstrap of first Superadmin password via environment, not logged); **web login screen and `Authorization` header in the same release**.

**Deliverables:** coordinated DSA-Web release (API + web login); staging deployment; 401/403 test matrix.

**Acceptance criteria:**
- Unauthenticated `/api/*` (except health and login) returns 401.
- Role-protected routes return 403 for Team users.
- Web app fully usable after login.
- Lost-token revocation works; deactivated user cannot authenticate.
- Automated tests for each rule (401/403 matrix, refresh/revocation, rate limit).

**Testing requirements:** backend automated tests for every acceptance criterion on an isolated DB.

**Verification requirements:** Manual web login/logout on staging; manual revocation check; backup confirmed before production cut-over.

**Approval gate:** Gate A, Gate B. Additional: backend owner sign-off. **Production deployment is not part of this unit**; it is gated by R1.

---

# PART C — SHARED INFRASTRUCTURE

## 6. S1 — Authentication (mobile) — MVP M1

**Objective:** Secure sign-in, session handling and sign-out in the app.

**Prerequisites:** foundation (F1–F3) completed; BT-2 Approved **and live on staging**. A9 is approved (opaque tokens, server-side sessions, etc.); token lifetimes and rotation come from BT-2 planning.

**Scope:** Login screen; auth gate; token storage via the F3 secure-storage wrapper (never AsyncStorage); implementation of the F3 interceptor hooks (Bearer; one refresh attempt, then clear and return to login); session store logic; role from `GET /api/auth/me`; logout calling the server and wiping tokens, query cache and file cache; session-expiry UX; **a minimal sign-out control (placed where the owner's tab bar allows; the More tab was removed on 2026-11-26) so that logout can be verified in the app** (MOD-06 later adds the About content). **Not in scope:** biometric unlock (deferred, A11).

**Deliverables:** working auth against staging; unit tests for token lifecycle.

**Acceptance criteria:**
- Wrong password rejected with a message.
- Expired access token refreshes transparently **once**; failed refresh returns to login.
- Revoked session returns to login.
- Tokens are never logged and never stored outside SecureStore.
- Role-dependent UI is driven by the server's `/me` response.
- Logout leaves no tokens or cached responses.

**Testing requirements:** unit tests for token lifecycle and interceptors (including refresh race); component tests for login form and validation; API integration against staging for login/refresh/logout/me.

**Verification requirements:** Manual on device: wrong password, expiry, revocation from the server side, logout wipe (inspect storage), airplane-mode login attempt.

**Approval gate:** Gate A, Gate B. Additional: **security review of the auth module by the backend owner**.

## 7. S2 — API integration foundation

**Objective:** One reliable, typed data layer for all feature modules.

**Prerequisites:** S1 Approved. (The generic client, query client, `AppError` model and offline conventions already exist from F3; S2 builds the endpoint layer on them.)

**Scope:** Per-feature endpoint modules on the F3 client; Zod schemas for **MVP endpoints only**; envelope normalisers; master-data hooks (firms, banks, products); connectivity probe via `GET /api/health`; offline banner wiring; read-cache persistence (non-sensitive, cleared on logout); minimum-app-version check if the backend exposes it. **Fixtures recorded from staging** for every MVP endpoint. The invoice-list schema is recorded after BT-3 if BT-3 has landed; otherwise it moves to MOD-03.

**Deliverables:** typed API layer; fixtures; contract-test suite.

**Acceptance criteria:**
- Every MVP endpoint response parsed by Zod.
- Schema drift fails CI.
- Errors map to `AppError` (`{error}`/`{errors}`; 5xx generic; 409/422 bodies preserved).
- Timeouts: 15 s default, 60 s uploads, 30 s PDF download (audit 07 §4).
- Contract suite green on staging.

**Testing requirements:** unit tests (schemas, normalisers, error mapper); MSW-based tests with recorded fixtures; contract suite against staging/test backend.

**Verification requirements:** Manual check of offline banner and error behaviour; fixtures confirmed to contain demo data only.

**Approval gate:** Gate A, Gate B.

## 8. BT-3 — Invoice pagination/search *(DSA-Web repository)*

**Objective:** Make the invoice list safe for mobile.

**Prerequisites:** BT-1 Approved. **Gates MOD-03 only** (files are already paginated). Position among the backend units and the filter scope (firm/month vs search only; the audit's BC-A5 lists only `page`/`limit`/`search` while MVP M6 expects firm/month filters) are **Deferred** to BT-3 planning; it must be done before MOD-03.

**Scope:** BC-A5: optional `page` / `limit` / `search` on `GET /api/invoices`; absent parameters keep the current behaviour. Additive only.

**Deliverables:** backend change; staging deployment; seeded dataset of ~1000 invoices on staging for scroll testing (audit 15 Phase 6).

**Acceptance criteria:**
- Absent params return the current payload unchanged.
- With params, response returns the page and total.
- Web app unchanged.

**Testing requirements:** backend tests for both modes; web regression.

**Verification requirements:** Manual comparison of paged vs unpaged results on staging.

**Approval gate:** Gate A, Gate B.

---

# PART D — FEATURE MODULES *(MVP, read-only)*

> Rules common to the **MVP feature modules MOD-01…MOD-06** (not presumed for MOD-TC, whose write/read-only status is decided in its own plan): show **server values only**; no tax/receivable/commission math; `en-IN` rupee formatting; account numbers masked to last 4; **no write controls**; no module may modify shared infrastructure beyond its approved plan — if S1/S2/F2 need a change, stop and raise it.

## 8a. MOD-TC — Telecalling *(owner-mandated first feature module)*

> **Owner decision, 2026-11-26.** Telecalling is the first feature module developed after the mobile project foundation is completed and approved. The audit had classed it Deferred, so **no audit baseline exists for its requirements or acceptance criteria**; everything below that the audit cannot supply is intentionally left to the unit's own analysis. Nothing here is invented.

**Objective:** Deliver Telecalling on mobile, as defined by the owner through this unit's requirements and Gate A. (Audit 06 #30 notes it as "likely the best fit for a phone (calls)" — an observation, not a requirement.)

**Prerequisites:**
- The mobile project foundation (F1–F3) is completed and reviewed by the owner, and the owner explicitly instructs the start. S1, S2 and BT units are **not** required before analysis and planning; the plan states which of them (if any) its **implementation** needs.
- **Analysis and planning do not wait for authentication (owner, 2026-11-26).** Where they can be done independently of BT-2/S1, they proceed; only implementation of parts that need authenticated APIs depends on them.
- Any shared infrastructure or backend change the analysis identifies as necessary must be Approved before implementation. If it is not yet available, the unit becomes **Blocked**; it does not work around it.

**Scope (to be fixed in analysis, not assumed):**
- Analysis of the web `Telecalling` screen in the DSA-Web repository (read-only): behaviour, inputs, call-queue UI, Excel/CSV lead import, states. Known from the audit: the screen is client-only, imports leads from Excel/CSV, seeds its queue with dummy records, and has no API and no backend table (audit 05, 06, 12 C11).
- API mapping: as of the audit there is **no Telecalling endpoint**. Analysis must establish what data exists, where it lives, and what is needed (no backend, a new backend in DSA-Web such as audit BC-20, or another approach). Any DSA-Web change is its own approved unit (BT-n).
- Mobile requirements, plan and acceptance criteria prepared and presented for Gate A.

**Deliverables:** `docs/modules/MOD-TC/` analysis, requirements, plan (with API mapping), acceptance criteria; then, after Gate A, implementation, tests, verification, completion report.

**Acceptance criteria:** Defined in the unit's `ACCEPTANCE_CRITERIA.md` and approved at Gate A. Baseline rules that always apply: no invented requirements; thin client (no duplicated server logic); no production data; security rules in `CLAUDE.md`.

**Testing requirements:** Per [TESTING_AND_VERIFICATION.md](../development/TESTING_AND_VERIFICATION.md) for all applicable areas; write-path areas are N/A only if analysis confirms the unit is read-only. Lead data (contacts, phone numbers) is personal data: tests use fictitious data only.

**Verification requirements:** Manual verification on iOS and Android; comparison with the web Telecalling behaviour where the approved criteria call for parity; verification of any phone-dialer or file-import behaviour the plan includes.

**Approval gate:** Gate A, Gate B. Gate A is where scope, data ownership and the read-only question are fixed. **The next module does not begin until MOD-TC is Approved and the owner instructs it.**

## 9. MOD-01 — Files (read) — MVP M3, M4, M5

**Objective:** Find any loan file and open its details.

**Prerequisites:** MOD-TC Approved; S2 Approved (and BT-2 state as required by the plan).

**Scope:** Files tab: infinite list on `GET /api/files` (`page`, `limit ≤ 100`, `status` comma list, `firm_id`, `bank_id`, `search`, `all`); search; filters (status, firm, bank; "include disbursed"); filter pick-lists from firms/banks/products and the 12 valid statuses; file detail from `GET /api/files/:id` (client, tap-to-call/mail, product, sales member, firm, banks with manager and sanction amount, status, review remarks). No client-side derived `/clients` section (no API).

**Deliverables:** Files tab and file-detail screen.

**Acceptance criteria:**
- Counts and result sets equal the web app for identical filters on staging data.
- Empty, loading, error and offline states present.
- No write controls.

**Testing requirements:** component tests (list, filters, detail); hook tests with MSW; contract tests for the file endpoints; navigation test (list → detail → back).

**Verification requirements:** Side-by-side comparison with the web for a documented set of filter combinations; manual tap-to-call/mail; offline and airplane-mode behaviour; long-name and large-text rendering.

**Approval gate:** Gate A, Gate B. Additional: **product walkthrough**.

## 10. MOD-02 — Home — MVP M2

**Objective:** At-a-glance counts and shortcuts.

**Prerequisites:** MOD-01 Approved.

**Scope:** Home tab with active-files and total-files counts from `GET /api/files?limit=1` pagination fields (`activeFilesCount`, `totalAllFiles`); shortcuts to Files and Invoices; pull-to-refresh; skeleton loading. **Does not use `/api/dashboard/metrics`** (TDS-rule inconsistency, audit C4/C7).

**Deliverables:** Home tab.

**Acceptance criteria:**
- Counts equal the web app's for the same staging data.
- Loading, empty and error states present.
- Shortcuts navigate correctly.

**Testing requirements:** component/hook tests; contract test for the counts fields.

**Verification requirements:** Manual comparison of counts with the web; pull-to-refresh and offline behaviour.

**Approval gate:** Gate A, Gate B.

## 11. MOD-03 — Invoices — list & detail — MVP M6, M7

**Objective:** Find an invoice and read its details.

**Prerequisites:** MOD-02 Approved; S2 Approved; **BT-3 Approved and live on staging**.

**Scope:** Invoices tab: paginated infinite list using the BT-3 parameters; search by number/client; filter by firm/month; detail from `GET /api/invoices/:id` (header, parties from snapshots, taxable/CGST/SGST/IGST/total, reverse-charge flag). No tax computation on the client.

**Deliverables:** Invoices tab and invoice-detail screen.

**Acceptance criteria:**
- Totals equal the web app's.
- No client-side tax math.
- A 1000-invoice staging dataset scrolls smoothly.
- Loading, empty, error and offline states present.

**Testing requirements:** component and hook tests; contract tests for invoice list/detail; pagination behaviour tests.

**Verification requirements:** Manual comparison with the web for sampled invoices; scroll performance on a physical device; search and filter correctness.

**Approval gate:** Gate A, Gate B. Additional: **finance stakeholder spot-check**.

## 12. MOD-04 — Invoice PDF — MVP M8

**Objective:** Open and share an invoice PDF.

**Prerequisites:** MOD-03 Approved.

**Scope:** Download `GET /api/invoices/:id/pdf` with the auth header via `expo-file-system` to the cache directory (`cache/dsa/`); open/share via `expo-sharing` and the OS viewer; PDF cache wiped on logout and under a size cap. No in-app PDF renderer (A14).

**Deliverables:** PDF action on invoice detail.

**Acceptance criteria:**
- PDF bytes equal a web download of the same invoice.
- PDF cache is cleared on logout.
- Download failure, timeout (30 s) and offline states handled with clear messages.

**Testing requirements:** unit tests for the download/cache utility; component tests for the action states; contract test for the PDF endpoint headers.

**Verification requirements:** Byte comparison (hash) against a web download; manual share to another app on iOS and Android; logout wipe inspection.

**Approval gate:** Gate A, Gate B. Additional: finance spot-check of rendered PDF.

## 13. MOD-05 — Invoice receipts (read) — MVP M9

**Objective:** See payments recorded against an invoice.

**Prerequisites:** MOD-03 Approved.

**Scope:** Receipts list from `GET /api/invoices/:id/remarks`: amount, date, bank, reference code, match info and server `warning`. Display only; no allocation or status computation.

**Deliverables:** Receipts section on invoice detail.

**Acceptance criteria:**
- Rows and warnings equal the web's for sampled invoices.
- Empty state for invoices with no receipts.
- No write controls.

**Testing requirements:** component tests; contract test for the remarks endpoint.

**Verification requirements:** Manual comparison with the web for invoices with zero, one and multiple credits, and with a server warning.

**Approval gate:** Gate A, Gate B.

## 14. MOD-06 — About / app info — MVP M10

**Objective:** Show app and environment info; provide access to sign-out.

**Prerequisites:** S1 Approved. (Scheduled after MOD-05 to complete the MVP set.)

**Scope:** About screen (its location is decided when built; the More tab was removed on 2026-11-26): app version, active API environment, user and role. The sign-out control is delivered by S1 and only re-hosted here.

**Deliverables:** About screen.

**Acceptance criteria:**
- Version and environment shown correctly for each EAS profile.
- Sign out wipes tokens, cached responses and PDFs.

**Testing requirements:** component tests; logout integration test.

**Verification requirements:** Manual on each build profile; inspect device storage after sign-out.

**Approval gate:** Gate A, Gate B.

---

# PART E — INTEGRATION, TESTING, RELEASE

## 15. INT-1 — MVP integration verification

**Objective:** Prove the separately approved modules work correctly together. **No new features.**

**Prerequisites:** MOD-TC and MOD-01 … MOD-06 all Approved.

**Scope:** Cross-module navigation; deep links (`dsa://files/<id>`, `dsa://invoices/<id>`); shared-cache behaviour; logout wipe across every module; session-expiry from any screen; consistency of states (loading/empty/error/offline) across modules; resolution of defects found at module boundaries. Fixes limited to integration defects; any change to an approved module is listed and re-verified for that module.

**Deliverables:** integration test report; list of defects found and fixed.

**Acceptance criteria:**
- MVP acceptance list (audit 14 §5) items 1–4 demonstrably true on staging.
- No module regression versus its approved completion report.

**Testing requirements:** full automated suite; Maestro flows for login → search file → open invoice → open PDF → sign out.

**Verification requirements:** Manual end-to-end walkthrough on iOS and Android.

**Approval gate:** Gate A, Gate B.

## 16. T1 — MVP hardening, security, QA

**Objective:** Release-grade quality and security.

**Prerequisites:** INT-1 Approved.

**Scope:** Maestro smoke suite; cleartext and non-allow-listed API URL refusal in release builds (MVP acceptance item 5); screenshot-protection decision (A23); secret and dependency scan; device matrix; accessibility pass; performance on throttled cellular; privacy review; no tokens or PII in logs.

**Deliverables:** QA report; open-defect list; security sign-off.

**Acceptance criteria:**
- Zero Critical/High open defects.
- Audit 16 §6 security requirements satisfied.
- Release builds refuse cleartext / non-allow-listed API URLs.

**Testing requirements:** full regression; security scans; E2E on preview builds.

**Verification requirements:** Manual device-matrix pass; manual offline/airplane tests; large-text and accessibility checks.

**Approval gate:** Gate A, Gate B. Additional: **product, security and backend-owner sign-offs**.

## 17. R1 — MVP internal release

**Objective:** Controlled internal distribution of the read-only MVP.

**Prerequisites:** T1 Approved; BT-1, BT-2, BT-3 **deployed to production** after a verified backup and rehearsed rollback; production HTTPS/exposure per A22; owner approval of distribution (A20).

**Scope:** Production EAS build; internal distribution (TestFlight / Play internal); staged rollout; OTA update policy; rollback plan; runbook; monitoring.

**Deliverables:** released build; runbook; monitoring.

**Acceptance criteria:**
- Pilot users complete the MVP acceptance list (audit 14 §5) on production.
- Rollback rehearsed.
- Backups verified.

**Testing requirements:** smoke suite against production-profile build; post-deploy checks.

**Verification requirements:** Pilot-user confirmation; manual check that no non-production URL or data is reachable from the production build.

**Approval gate:** Gate A, Gate B. Additional: pilot feedback reviewed. **Approval of R1 does not schedule any post-MVP module**; the owner must scope each separately.

---

# PART F — POST-MVP (NOT SCHEDULED)

Candidate modules X-01 … X-10 are listed in [IMPLEMENTATION_ROADMAP.md §10](IMPLEMENTATION_ROADMAP.md) with their backend prerequisites. None may be analysed, planned or started until the owner approves its scope and adds it to this sequence. When added, it must be defined here with the same eight fields.

File-journey features and Expo Web are **deferred** and have no unit. (Telecalling is no longer deferred: see MOD-TC in §8a.)

## 8b. MOD-FL — File Logged-in (Dashboard) *(owner request, 2026-11-26, after MOD-TC)*

Objective: the Dashboard's File Logged-in card on the Home tab, as in the owner's five reference screenshots (list, Edit form, New File Entry form, Log in note, Documents panel). Prerequisites: foundation completed. Scope, requirements, decisions and acceptance criteria are in `docs/modules/MOD-FL/`. Writes (create / update / delete a file) go through the web's existing endpoints; Log in note data is client-only, as in the web. Out of scope: Disbursement pad, Accounts card, file-journey timeline, authentication. Gate: owner verification on a device and against a live backend, then Gate B.
