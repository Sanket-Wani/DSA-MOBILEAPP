# 08 — Backend Reusability & Required Changes

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Based on [02](02_BACKEND_API_INVENTORY.md)–[04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md). Changes are recommended **only where the audit found concrete evidence**; none were made. Every change must be additive and web-compatible unless stated.

## 1. Are the existing APIs sufficient for mobile? — Verdict [I]

**Functionally mostly yes; operationally no.** The REST surface covers files, invoices, accounts, banking, reports, P&L and compliance with JSON that a phone can consume. Blocking gaps are (1) **no authentication**, (2) **unbounded list endpoints**, (3) **non-idempotent money writes**, (4) **business rules living in the web client**, (5) **no push/device infrastructure**. Everything else is polish.

## 2. Reuse As-Is

| Component | Why it is mobile-ready |
|---|---|
| `GET /api/health` | cheap connectivity/DB probe |
| Master data: `/api/products`, `/sales-members`, `/banks`, `/firms`, `/voucher-types`, `/receiving-accounts`, `/tax-rates` | small, stable, cacheable pick-lists |
| `POST /api/tax-rates/calculate` + `services/taxService.ts` | authoritative GST computation |
| `GET /api/files` (paginated/filterable), `GET /api/files/:id`, `GET /api/files/preview-id` | pagination, search, filters already present |
| `GET /api/invoices/:id/pdf`, `/logo` | server-rendered PDF from immutable snapshots (needs auth header only) |
| `GET /api/invoices/:id/remarks` | fully computed credit/match/warning data |
| `GET /api/reports/gst\|tds`, `GET /api/pnl` | server-side aggregation, parameterised |
| `GET /api/banking/accounts`, `/accounts/:id/transactions?month=` | month-scoped by default |
| `GET /api/compliance/documents`, `/:id/file` | scoped by firm/FY |
| `/api/ledger` (GET) | flat tree, small |
| Services: `refCodeService`, `invoiceSuggestionService`, `bankStatementService` (logic), `pdfService` | pure server logic |
| DB schema + integrity mechanisms (FKs, CHECKs, snapshots) | unchanged |
| `audit()` helper | reusable once extended |

## 3. Reuse With Modifications

| ID | Component | Change | Evidence | Web impact |
|---|---|---|---|---|
| BC-01 | `middleware/authMiddleware.ts`, `routes/auth.ts`, `requireSuperadmin`, `users` table | Replace impersonation with real token verification; enforce roles; add credentials + sessions | [03](03_AUTHENTICATION_SECURITY_AUDIT.md) §1 | **Breaking for web** — web must add a login screen and send the token (`src/api/client.ts`, `AuthContext.tsx`) |
| BC-03 | `GET /api/invoices`, `/api/accounts`, `/api/disbursements` (summary), `GET /api/ledger` (small) | Accept optional `page`, `limit`, `search`, `status`, date filters; **keep returning everything when params are absent** (web unchanged) | unbounded `SELECT *` / 6-table JOIN (`invoices.ts:265`, `accounts.ts:7`, `disbursements.ts:178`) | None if additive |
| BC-04 | `GET /api/accounts`, `/api/invoices/:id/remarks`, `/api/commissions/invoice/:id` | Add server-computed fields (receivable allocation, record status, commission amounts) currently derived in `src/utils/receivables.ts`, `src/utils/commission.ts`, `Accounts.tsx#computeRecordStatus`; port logic server-side **with tests** and have web keep its own until switched | [04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) §5 | None if additive |
| BC-05 | `POST /api/invoices`, `/api/disbursements`, `/api/invoices/:id/credits`, `POST /api/files` | Honour an optional `Idempotency-Key` header (store key→response for a window); phones retry on flaky networks | no uniqueness/idempotency anywhere on these routes | None (header optional) |
| BC-06 | `POST /api/invoices` | `catch` returns **400 for every error incl. internal**; use 400 for validation, 500 for server faults | `invoices.ts` catch → `status(400)` | Web reads `error` only → safe |
| BC-07 | `GET /api/dashboard/metrics` | Align pending/completed definition with the UI (`dashboard.ts` uses `194H`→10% else 2%, `entered>=total` rules; web uses `computeRecordStatus`/per-invoice `tds_rate`), add per-firm filter; or retire in favour of BC-04 | `dashboard.ts` vs `Accounts.tsx` | Endpoint currently unused by web |
| BC-08 | `routes/files.ts` + `schema.sql`/`migrate.ts` status set | Make accepted statuses == DB CHECK values (`'In Progress'`/`'Eligible'` are accepted by code but not by the CHECK; default for POST is `'In Progress'`) | `files.ts` POST default vs `schema.sql` CHECK | Verify what web sends first |
| BC-09 | `PUT /api/files/:id`, `PUT /api/accounts/:invoiceId` | Optional optimistic concurrency (`If-Match`/`updated_at` compare) to prevent silent overwrite between phone and desktop; PUT currently also rewrites the **shared** client row | `files.ts:520+` | None if optional |
| BC-13 | Error handling in all routes | Return stable `{error, code?}`; never leak `err.message` for 5xx in production | route `catch` blocks | None |
| BC-14 | `server/db.ts` / uploads / assets | Make DB path and storage roots configurable (`DSA_DB_PATH`, `UPLOAD_DIR`) and independent of `process.cwd()`; load env (`dotenv` is declared but unused) | `db.ts:9`, `banking.ts`, `commissions.ts`, `complianceService.ts`, `invoices.ts` logo route | None |
| BC-15 | CORS | Add an allow-list **only if** Expo Web is a target; native apps need none | no `cors` usage | None |
| BC-16 | `audit()` coverage | Add events for invoice create, credits, ledger edits, disbursements, approvals, statement upload, login | only 11 action names present (see [03](03_AUTHENTICATION_SECURITY_AUDIT.md) §5) | None |
| BC-17 | Money columns | Long-term: migrate `REAL` rupee columns to integer paise like banking | `schema.sql` | Large; **not** a mobile prerequisite (R-04) |

## 4. Missing / Recommended

| ID | Item | Needed for | Evidence of need |
|---|---|---|---|
| BC-01a | `POST /api/auth/login`, `/logout`, `/refresh`, password change/reset, `sessions` table, rate limiting | any release | no such code |
| BC-10 | `GET /api/clients`, `GET /api/clients/:id` (optional) | client-centric mobile view | clients only reachable through files |
| BC-11 | Mobile-friendly summary endpoints (e.g. file-with-latest-invoice, "my pending actions") — **only if** MVP screens need >1 round trip after pagination | dashboard/list performance | to be measured after BC-03 |
| BC-12 | `POST /api/devices` (push token), notification sender, event hooks | push notifications | no device/notification code |
| BC-18 | `GET /api/meta` or `/api/health` extension: server version, **minimum supported app version** | forced-upgrade control | no versioning |
| BC-19 | Persistence for the file journey (queries, doc collection, disbursement pad) — **only if product confirms** | parity with web journey | state is client-only |
| BC-20 | Telecalling backend — **only if product confirms** | telecalling on mobile | none exists |
| BC-21 | Download variant for PDFs (`?disposition=inline`) | in-app viewers | `attachment` header on invoice PDF |
| BC-22 | Test harness DB isolation (`DSA_DB_PATH` for tests) | safe CI contract tests | tests seed the dev DB (`tests/runAll.ts`) |
| BC-23 | `requirements.txt` + startup check for Python deps; timeout on the parser spawn | stable uploads | no pinned deps; no timeout seen |

## 5. Do Not Duplicate (must remain server-side)

GST/TDS computation (`taxService`) · invoice numbering and snapshots · PDF generation · file-ID generation · disbursement-vs-sanction cap · approval transitions · statement duplicate/continuity checks and ref-code allocation · invoice↔bank-transaction linking rules · P&L/GST/TDS aggregation · compliance slot/format validation · role enforcement. Mobile may **display** server-computed values and may perform *cosmetic* pre-validation (required fields, regex) that mirrors server rules, but the server result is final.

## 6. Dependency order of backend work

```mermaid
flowchart LR
  A["BC-14 config/paths/env"] --> B["BC-01 auth + sessions"]
  B --> C["BC-16 audit coverage"]
  B --> D["BC-03 pagination"]
  D --> E["BC-04 computed fields"]
  E --> F["BC-05 idempotency"]
  F --> G["write-enabled mobile screens"]
  B --> H["BC-12 devices/push"]
  A --> I["BC-22 test DB isolation"] --> J["contract tests for mobile"]
```

Backend work is a **separate track** that must lead the mobile track by at least the auth step (see [11](11_PHASED_IMPLEMENTATION_ROADMAP.md)).

## 7. Compatibility rules for backend changes
1. Additive only: new optional params, new fields, new endpoints. No renames/removals while the web app is live.
2. Run the existing suite (`npm test`) against an **isolated** DB (needs BC-22 first), never the production file.
3. Auth rollout must be coordinated with the web client in the same release; there is no safe partial state (turning on auth breaks web until it sends tokens).
4. Do not touch the live production server from this workstream; stage changes in a separate environment ([09](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md)).
