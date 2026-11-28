# 10 — Risks, Gaps & Decisions

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Severity reflects impact **on the mobile initiative and on the integrity of financial data**, using code evidence. "Evidence" cites repository locations; **[U]** marks items that need verification outside the repo.

## 1. Risk register (prioritised)

### Critical

| ID | Finding | Evidence | Impact | Recommended resolution |
|---|---|---|---|---|
| **R-01** | **No authentication/authorization**: every `/api` request runs as the first Superadmin; role checks are no-ops | `server/middleware/authMiddleware.ts`; `app.ts`; `db.ts` drops `password_hash`; [03](03_AUTHENTICATION_SECURITY_AUDIT.md) | Anyone reaching the API can read/alter/delete all financial data, create users, download tax filings. A mobile app multiplies exposure (public Internet, lost devices) | Build real auth (BC-01) **before** any mobile release or API exposure; coordinate with web client; D-01/D-02 |

### High

| ID | Finding | Evidence | Impact | Recommended resolution |
|---|---|---|---|---|
| **R-02** | Production topology, TLS, exposure model unknown; mobile needs public HTTPS | no deploy/proxy files; README "only run where access is restricted" | Cannot design connectivity or assess exposure; ATS/cleartext failures | Verify live setup (read-only, by the owner); decide D-04; create staging |
| **R-03** | Possibly real bank statements and an invoice template are committed to git | `banking statements/*.pdf` (5 files tracked), `Mavin Credit Invoice Format 1_Standard.xlsx`, `docs/PRODUCTION_AUDIT.md` P1-1; contents **[U]** | Sensitive data exposure to anyone with repo access; the mobile repo/CI would widen access | Confirm repo privacy; inspect (by the owner) whether real; purge from history if real; keep samples out of repos |
| **R-04** | Money stored as `REAL` in invoices/ledger/disbursements/files (paise only in banking/credits/commissions) | `schema.sql`; `taxService.roundToTwoDecimals` | Rounding drift between clients/reports; mixed conversions at API edge | Not a mobile blocker; plan migration to integer paise separately; mobile must not do money arithmetic |
| **R-05** | Business logic duplicated/inconsistent: receivables, commission and status computed in the web client; dashboard endpoint uses a different TDS rule | `src/utils/receivables.ts`, `commission.ts`, `Accounts.tsx#computeRecordStatus`, `routes/dashboard.ts` (194H→10% else 2%), `pnl.ts` SQL | Mobile would become a 3rd copy; numbers could differ between devices | Expose computed fields server-side (BC-04, BC-07) with tests; mobile renders only |
| **R-06** | **File journey data and disbursement pad are not persisted**; legacy Disbursements/FileApprove/FileLoggedIn are orphaned; Telecalling has no backend | `NewFileLoggedIn.tsx` (`useState` maps, "visual only for now"); no `apiRequest` in `DisbursementPad/StageQueries/DocumentCollection`; grep for importers; `Telecalling.tsx` | Features users may believe exist cannot be ported; loan **tranches exist in API but are unused by active UI**; risk of building mobile on phantom behaviour | Product decision D-05/D-06 before scoping; do not build mobile screens for these until persisted |
| **R-07** | Unbounded list endpoints (`/api/invoices`, `/api/accounts` 6-table JOIN, `/api/disbursements` summary) | `invoices.ts:265`, `accounts.ts:7`, `disbursements.ts:178` | Slow/large payloads on cellular; sync SQLite blocks event loop | BC-03 additive pagination/search |
| **R-08** | Non-idempotent money/number-generating POSTs | `invoices.ts:106`, `disbursements.ts:86`, `invoices.ts:364`, `files.ts:315` | Retries on flaky mobile networks create duplicate invoices (consuming invoice numbers), duplicate tranches/credits | BC-05 `Idempotency-Key`; disable write screens offline |

### Medium

| ID | Finding | Evidence | Impact | Recommended resolution |
|---|---|---|---|---|
| R-09 | File status mismatch: code accepts `'In Progress'`/`'Eligible'`, DB CHECK does not; POST defaults to `'In Progress'` | `files.ts` POST vs `schema.sql`/`migrate.ts` CHECK | Create without explicit status could 500 (needs runtime confirmation) | BC-08; verify what web sends |
| R-10 | Ad-hoc schema evolution on every boot; DB path hard-coded; tests seed the dev DB | `migrate.ts`, `db.ts:9`, `tests/runAll.ts` | Unsafe to run tests/CI against shared data; risky for backend changes | Isolate test DB (BC-22); long-term numbered migrations |
| R-11 | cwd-dependent paths (uploads, logo assets, python script) | `banking.ts`, `commissions.ts`, `complianceService.ts`, `invoices.ts` | Mis-started server writes/reads wrong folders | BC-14 |
| R-12 | `dotenv` declared but never loaded; new secrets have no loading path | grep | Token secret/config can't be supplied reliably | Load env explicitly or via supervisor; document |
| R-13 | Stale docs contradict code (login, credentials, role switcher, scripts, tests) | `docs/PRODUCTION_AUDIT.md`, `README.md` §4–5 | Teams may assume protections that do not exist | Refresh docs after auth decision (outside this audit's scope to edit) |
| R-14 | Statement parsing depends on external Python libs without pinned requirements and without timeout | `bankStatementService.ts`, `scripts/parse_bank_statement.py` | Upload failures/hangs; environment drift | BC-23; keep upload desktop-first |
| R-15 | Shared client row overwritten by file create/edit (find-by-company-name, then UPDATE) | `files.ts` POST/PUT | Editing a file on a phone changes client data for all that client's files | Decide intended semantics (D-07); show warning in UI; BC-09 |
| R-16 | No optimistic concurrency; full-replace PUTs | `files.ts:520`, `accounts.ts:70` | Phone/desktop edits silently overwrite each other | BC-09 |
| R-17 | Thin audit trail (11 action names) and meaningless user attribution | `audit.ts` usage grep | Cannot trace mobile-originated changes | BC-16 after auth |
| R-18 | Error leakage: route-level 500s return `err.message` | all routes | SQL/internal details to clients | BC-13; map 5xx generically in mobile |
| R-19 | Hard-coded single-tenant assumptions (default receiving bank ids 1/2, default bank GST, forced `@vinayakassociates.in`, firm logos by name) | `accounts.ts:~100`, `masterData.ts:131`, `users.ts`, `invoices.ts` logo | Breaks if firms/banks change; confusing for mobile pick-lists | Document; configurable later; do not copy into mobile |
| R-20 | Dates/timezones: `new Date(invoice_date)` + local timezone for invoice month/year; free-text `disbursement_date` | `invoices.ts`, `disbursements.ts` | Off-by-one-day at month/FY boundaries depending on server TZ | Verify server TZ **[U]**; normalise on server |
| R-21 | Sensitive data exposure surface: full account numbers/firm bank details in list responses; unencrypted uploads | `banking.ts` GET /accounts, `firms` | Higher consequence on lost devices/caches | Mask by default (D-03); screen-capture protection; clear caches |
| R-22 | `xlsx` 0.18.5 advisory reported by the earlier audit; client-side only | `docs/PRODUCTION_AUDIT.md` P1-4; `package.json` — **[U] not re-verified** | Malicious spreadsheet import (Telecalling) | Not a mobile issue; track separately |
| R-23 | No push/device/notification infrastructure | grep | Push cannot ship without backend work | BC-12 (Phase 2) |
| R-24 | No staging environment / CI represented | repo | No safe place to test auth/mobile | Create staging; CI |

### Low

| ID | Finding | Evidence | Impact | Recommended resolution |
|---|---|---|---|---|
| R-25 | SQLite single-writer/single-instance limits | [04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) §6 | Not a current constraint; no load data **[U]** | Keep SQLite; revisit on stated triggers |
| R-26 | Invoice numbering is global per FY, not per firm (`firmId` param unused) | `invoices.ts#generateNextInvoiceNumber` | May conflict with GST per-GSTIN series expectations **[U]** (CA confirmation) | Confirm with CA; unchanged by mobile |
| R-27 | Mobile UX challenge: web is desktop-dense (2k-line modules, wide tables, keyboard-first) | [05](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md) | Direct port yields poor UX | Redesign flows; MVP read-first |
| R-28 | Cached-master-data list in web client references non-existent routes | `src/api/client.ts` (`/api/users/sales-team`, `/api/accounts/receiving-banks`) | Dead cache entries; harmless | Do not copy into mobile |
| R-29 | No lint/CI; limited automated tests for UI | repo | Regression risk during backend changes | CI in backend track |
| R-30 | Public store distribution implications (privacy/data-safety, review) **[U]** | — | Release delays | Decide distribution mode D-08 |

## 2. Dependencies (external to the code)
Apple/Google developer accounts; Expo/EAS account; a staging server + domain/TLS; Sentry (or equivalent); stakeholder decisions D-01…D-08; CA confirmation on numbering; owner verification of production topology.

## 3. Unresolved decisions

| ID | Decision | Options | Recommendation | Needed by |
|---|---|---|---|---|
| D-01 | Auth/token model | opaque sessions (revocable) vs signed JWT + refresh | Opaque access+refresh tokens stored hashed in `sessions` | Phase 0 |
| D-02 | Authorization scope for `Team` | global access (as today) vs scoped by firm/owner | Decide per role matrix; start with Superadmin/Team parity, enforce server-side | Phase 0 |
| D-03 | Masking of account numbers/firm bank details in API for mobile | none / last-4 by default / role-based | last-4 default for non-admin | Phase 4 |
| D-04 | Network exposure | public HTTPS + auth vs VPN/IP allow-list | public HTTPS **after** auth | Phase 0 |
| D-05 | File-journey persistence | build backend vs keep web-only vs drop | product call; blocks mobile scope #11 | before Phase 7 |
| D-06 | Disbursement source of truth (pad vs `/api/disbursements`) and Telecalling scope | — | product call | before Phase 7 |
| D-07 | Client record semantics (shared vs per-file) | keep shared + warn / snapshot per file | keep shared + warn | Phase 6 |
| D-08 | Distribution (internal/MDM/TestFlight vs public store) | — | internal first | Phase 12 |
| D-09 | Include Zustand? | yes (session/prefs) / Context only | Context-only acceptable; Zustand if interceptors need non-React access | Phase 1 |
| D-10 | Is the web app to be updated for auth in the same release? | yes (required) | yes — no safe partial state | Phase 0 |

## 4. Summary counts
Critical 1 · High 7 · Medium 16 · Low 6 (30 findings). Detailed backend changes: [08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md). Sequencing: [11](11_PHASED_IMPLEMENTATION_ROADMAP.md).
