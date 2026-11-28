# 06 — Web-to-Mobile Feature Mapping

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Web implementation and API columns come from [02](02_BACKEND_API_INVENTORY.md) and [05](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md). Mobile columns are **recommendations**, not facts.
> **Global prerequisite for every mobile row:** real authentication on the backend ([03](03_AUTHENTICATION_SECURITY_AUDIT.md), BC-01 in [08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md)). It is not repeated per row.

**Priority classes:** **MVP** = Mobile MVP · **P2** = Phase 2 · **DF** = Desktop-first / not initially recommended · **INV** = Requires further investigation.

## 1. Mapping table

| # | Feature | Existing web implementation | Existing API | Mobile requirement | Mobile UX approach | Backend changes required | Priority |
|---|---|---|---|---|---|---|---|
| 1 | Session / identity | `AuthContext` + `/auth/me`; no login UI | `GET /api/auth/me` (impersonation) | Sign in, stay signed in, sign out, session expiry handling | Login screen → secure token storage → biometric re-unlock (optional) | **Build login/logout/refresh, hashing, sessions** (BC-01); web must adopt too | MVP |
| 2 | Dashboard (counts) | `NewDashboard` shows File and Accounts tabs; no KPI cards | `GET /api/dashboard/metrics` (unused by web), `/api/files?limit=1` | At-a-glance: active files, disbursements, pending/completed invoices | Home screen with 4 KPI cards + quick links | Reconcile `dashboard.ts` pending/completed logic with the web definition (BC-07) | MVP |
| 3 | Global record search | Command palette → `/api/files?search=`, `/api/accounts` | same | Find a file/invoice fast | Search bar on Files and Invoices lists | None | MVP |
| 4 | **Clients** | No client screen; clients are embedded in file records, de-duplicated by company name | none dedicated (`GET /api/files` returns client fields; `GET /api/clients/:id/banks`) | View client details (company, GST, contact, call/email) | "Client" section on file detail; tap-to-call/mail | Optional `GET /api/clients` + `/:id` (BC-10) **only if** a client-centric view is required; otherwise derive from files | P2 (derived view in MVP file detail) |
| 5 | File list & filter | `NewFileLoggedIn` table + filters | `GET /api/files` (paginated) | Browse, filter by status/firm/bank, search | Infinite list of cards, filter sheet, status chips | None (already paginated) | MVP |
| 6 | File detail | Row expansion / edit panel | `GET /api/files/:id` | Read full loan file incl. multi-bank allocation | Detail screen with sections | None | MVP |
| 7 | Create file | Inline create (multi-bank, new product/sales member) | `POST /api/files`, `preview-id`, master data | Log a new file in the field | Stepper form (client → loan → banks) with pick-lists | Fix status default/CHECK mismatch (BC-08); idempotency key (BC-05) | MVP (basic) / P2 (multi-bank, inline master-data creation) |
| 8 | Edit file / change status | Edit panel; `PUT /files/:id` | `PUT /api/files/:id` | Update stage/status, sanction amount | Status sheet; edit form | Optimistic-concurrency token (BC-09); PUT is full-replace and mutates shared client row | MVP (status only) / P2 (full edit) |
| 9 | Delete file | Delete (blocked if invoices) | `DELETE /api/files/:id` | Rare, destructive | Hide in mobile | None | DF |
| 10 | File approve / reject | Legacy `FileApprove` (orphaned) | `GET /eligible`, `POST /:id/approve\|reject` | Superadmin approval on the go | Approval inbox with approve/reject + remarks | Role enforcement (BC-01); confirm product still uses this flow (R-06/INV) | INV (likely P2) |
| 11 | **File journey** (queries, documents, disbursement pad, notes) | UI state only in `NewFileLoggedIn` — **not persisted** | **none** | Unknown — product intent unclear | — | New persistence APIs would be a *new feature*, not a port | INV |
| 12 | **Loans / tranches (disbursements)** | Legacy `Disbursements` (orphaned); pad is local state | `GET /api/disbursements`, `/lookup/:fileId`, `POST /api/disbursements` | Record a tranche; view remaining vs sanction | Tranche list + "Add tranche" sheet showing remaining amount | Idempotency (BC-05); confirm which UI is the intended source of truth | P2 (after INV on #11) |
| 13 | Create invoice | `CreateInvoices` with live GST preview | `GET /invoices/lookup/:fileId`, `POST /tax-rates/calculate`, `POST /invoices`, `GET /tax-rates`, `/firms` | Raise an invoice from a disbursed file | Guided form; GST preview from server; confirm sheet showing number/total | Idempotency (BC-05); correct 400-for-all-errors (BC-06) | P2 (high business value, high risk: money + numbering) |
| 14 | Invoice list & detail | `InvoiceViewer` | `GET /api/invoices` (unbounded), `GET /:id` | Look up an invoice, see totals | Searchable list + detail | **Pagination + search params** (BC-03) | MVP |
| 15 | Invoice PDF | open blob in new tab | `GET /invoices/:id/pdf` (attachment) | View/share invoice PDF | Download to cache → native viewer / share sheet | None for MVP (needs auth header) | MVP |
| 16 | Receipts / "Amount Credited" | `InvoiceRemarks` | `GET /invoices/:id/remarks`, `POST/PUT/DELETE credits`, `PUT tds-rate`, `GET /receiving-accounts` | Record a payment against an invoice | Credit list + add sheet (amount, date, bank, ref code) | Expose computed allocation/status (BC-04); idempotency | P2 |
| 17 | Accounts / collections ledger | `Accounts` table; status computed client-side | `GET /api/accounts` (unbounded), `PUT /api/accounts/:invoiceId` | See what is collected vs pending | Invoice cards with colour status; detail with 3 sections | Pagination (BC-03); server-computed status (BC-04) | MVP (read) / P2 (edit) |
| 18 | Sub-commission | `SubCommission` | `/api/commissions/*` | Track commission payables/payments | Per-invoice section | Server-computed commission amounts (BC-04); file upload from camera/picker | P2 |
| 19 | GST report | `GSTReport` + Excel export | `GET /api/reports/gst` | Monthly GST snapshot | Summary + list; share as PDF/CSV (generated client-side from JSON) | None | P2 |
| 20 | TDS report | `TDSReport` | `GET /api/reports/tds` | Same | Same | None | P2 |
| 21 | P&L statement | `PnLStatement` (12-month grid) | `GET /api/pnl`, `PUT /pnl/folders/:id` | Executive view | Read-only summary + month drill-down | None (read) | P2 (read-only) / DF (folder classification) |
| 22 | Banking: accounts & statuses | `Banking` | `GET /banking/accounts`, `account-holders` | See account list + month completion | Account cards with progress | Mask account numbers (D-03) | P2 |
| 23 | Banking: statement upload | drag/drop PDF; gap & duplicate dialogs | `POST /accounts/:id/upload-statement`, pending-statement endpoints | Upload a PDF statement | Document picker; show 409/422 resolution flows | Parser dependency/timeouts (R-14) | DF (upload) — desktop remains primary |
| 24 | Banking: transactions & reconciliation | `BankingTransactions` | `GET /accounts/:id/transactions`, `PUT remarks\|ledger-head\|invoice`, `GET invoice-suggestions` | Review & tag transactions | Month list; swipe/sheet to set remarks/head; suggestion picker | Pagination for large months (BC-03) | P2 |
| 25 | Ledger heads | `LedgerHeadPanel` tree CRUD | `/api/ledger*` | Pick a head when tagging | Read-only tree picker | None | P2 (picker) / DF (tree editing) |
| 26 | Compliance documents | `Compliance` | `/api/compliance/documents*` | Upload/view TDS/GST/IT PDFs; verify | Slot list per FY/category; camera/picker upload; PDF view | Role enforcement (BC-01) | P2 |
| 27 | Users management | `Users` | `/api/users*` | Admin only | — | Credential management (BC-01) | DF |
| 28 | Settings: banks | `Settings` | `/api/settings/banks*` | Admin only | — | — | DF |
| 29 | Master data pick-lists | dropdowns with 5-min cache | `/api/products`, `/sales-members`, `/banks`, `/firms`, `/tax-rates`, `/voucher-types`, `/receiving-accounts` | Selects in forms | TanStack Query with long `staleTime` | None | MVP (needed by #7) |
| 30 | Telecalling | Excel/CSV lead import, client-only | **none** | Unknown — likely the best fit for a phone (calls) | — | Entire backend feature absent | INV |
| 31 | Audit log viewer | none (table written only) | none | — | — | — | DF |
| 32 | Push notifications | none | none | Alerts (new approval, payment) | `expo-notifications` | **Device registry + sender** (BC-12) | P2 |
| 33 | Keyboard shortcuts / command palette | `src/keyboard/*` | — | — | — | — | DF (not applicable) |

## 2. Resulting scope

**Mobile MVP (read-heavy, low-risk):** login/session (#1) · dashboard (#2) · search (#3) · file list/detail/status change (#5, #6, #8-status) · basic create file (#7) · invoice list/detail/PDF (#14, #15) · accounts read-only (#17 read) · master-data lookups (#29).

**Phase 2:** create invoice (#13) · receipts (#16) · accounts edit (#17) · sub-commission (#18) · GST/TDS/P&L read-only (#19–21) · banking views and reconciliation tagging (#22, #24, #25 picker) · compliance (#26) · disbursement tranches (#12) · derived clients view (#4) · approvals (#10) · push (#32).

**Desktop-first:** delete file (#9) · statement upload (#23) · ledger-tree editing · P&L folder classification · users/settings (#27, #28) · audit log · keyboard layer.

**Requires further investigation before any build:** file journey persistence (#11), telecalling (#30), approval flow relevance (#10), whether the disbursement pad or legacy `Disbursements` screen is authoritative, whether Team users need scoped access (D-02).

## 3. Rationale for the MVP cut
1. Reads are safe: no GST/numbering/ledger side-effects and no duplicate-submit risk while idempotency is absent.
2. Money-creating writes (invoice, credit, disbursement) wait for idempotency + server-computed fields (BC-04/05).
3. Features that rely on data the web app does not persist (#11, #30) cannot be ported until product defines them.
