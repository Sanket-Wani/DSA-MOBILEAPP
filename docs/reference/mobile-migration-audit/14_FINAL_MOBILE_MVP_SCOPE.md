# 14 — Final Mobile MVP Scope

> Supersedes the MVP cut in 06. Principle: the first release is **read-only** and uses only endpoints that already exist (plus auth and one additive pagination change), because every write path currently lacks idempotency and concurrency control ([12](12_AUDIT_REVIEW_AND_VALIDATION.md) C5). Whether a read-only first release is acceptable is **a decision for you** ([13](13_FINAL_ARCHITECTURE_DECISIONS.md) §C).

## 1. MVP — must be implemented initially

| # | Feature | Mobile behaviour | Existing API dependency | Backend change needed? |
|---|---|---|---|---|
| M1 | Sign-in / session / sign-out | Login, secure token, silent refresh, logout wipes caches; role from `/me` | `GET /api/auth/me` (re-purposed) + new login/refresh/logout | **Yes — BC-A1, BC-A2** (blocking) |
| M2 | Home | Counts: active files and total files; shortcuts to Files/Invoices | `GET /api/files?limit=1` → `pagination.activeFilesCount`, `totalAllFiles` | No |
| M3 | Files list | Infinite list; search; filters: status (comma list), firm, bank; "include disbursed" toggle | `GET /api/files` (`page`, `limit≤100`, `status`, `firm_id`, `bank_id`, `search`, `all`) | No |
| M4 | File detail | Client (company, contact with tap-to-call/mail), product, sales member, firm, banks with manager and sanction amount, status, review remarks | `GET /api/files/:id` | No |
| M5 | Filter pick-lists | Firms, banks, products, statuses | `GET /api/firms`, `/api/banks`, `/api/products` | No |
| M6 | Invoices list | Infinite list, search by number/client, filter by firm/month | `GET /api/invoices` (currently unbounded) | **Yes — BC-A5** (additive pagination/search) |
| M7 | Invoice detail | Header, parties (snapshots), taxable/CGST/SGST/IGST/total, reverse-charge flag | `GET /api/invoices/:id` | No |
| M8 | Invoice PDF | Download with auth header → OS viewer/share | `GET /api/invoices/:id/pdf` | No (needs auth header, covered by BC-A1) |
| M9 | Invoice receipts (read) | List of credits with amount, date, bank, ref code, match info and server `warning` | `GET /api/invoices/:id/remarks` | No |
| M10 | About / app info | Version, API environment, sign out | — | No |

Display rules: show server values only; no tax/receivable/commission math; rupee formatting `en-IN`; account numbers last-4 (A24).

**Explicitly not in MVP although audited as feasible:** accounts ledger, dashboard-metrics endpoint, any create/update/delete.

### MVP backend footprint
Required before MVP: **BC-A1, A2, A3, A4, A5, A6** (see 13 §B2). Everything else is read-only on existing endpoints.

## 2. Phase 2 — after MVP

| Feature | API | Backend prerequisites |
|---|---|---|
| Change file status (status-only) | new status patch (preferred) or `PUT /api/files/:id` | BC-B2 (concurrency), BC-B6 |
| Create file (multi-bank, new product/sales member) | `POST /api/files`, `preview-id`, master-data POSTs | BC-B1, send valid status explicitly |
| Accounts ledger (read, then edit) | `GET/PUT /api/accounts` | BC-B3, BC-B4 (read); BC-B2, BC-B6 (edit) |
| Record receipts / TDS rate | `POST/PUT/DELETE /api/invoices/.../credits`, `PUT tds-rate` | BC-B1, BC-B4, BC-B6 |
| Create invoice | `GET /invoices/lookup`, `POST /tax-rates/calculate`, `POST /invoices` | BC-B1, BC-B5, BC-B6; CA confirmation of numbering series |
| Disbursement tranches | `/api/disbursements*` | BC-B1, BC-B3; product decision on source of truth |
| Sub-commission | `/api/commissions/*` | BC-B4 |
| GST / TDS reports, P&L (read-only) | `/api/reports/*`, `/api/pnl` | none (read) |
| Compliance documents (view, upload, verify) | `/api/compliance/*` | BC-B7 roles |
| Banking views + transaction tagging (picker) | `/api/banking/*`, `/api/ledger` | BC-B3 for large months |
| Approvals (approve/reject) | `/api/files/eligible`, `/:id/approve\|reject` | BC-A1 roles; confirm the flow is still used |
| Derived Clients view | from files | none; `/api/clients` only if needed |
| Biometric unlock; in-app PDF viewer | — | — |

## 3. Desktop-first (stay primarily on web)
Bank statement upload and gap/duplicate resolution; ledger-tree editing; P&L folder classification; Users and Settings administration; file delete; audit-log review; Excel import/export; keyboard shortcuts/command palette.

## 4. Deferred — not currently required
Push notifications; Telecalling (dummy, client-only UI — [12](12_AUDIT_REVIEW_AND_VALIDATION.md) C11); file-journey features (stage queries, document-collection checklist, disbursement pad, notes — **not persisted by the backend**); dashboard-metrics endpoint parity (needs TDS-rule decision); offline writes; Expo Web.

## 5. MVP acceptance (product level)
1. A signed-in user can find any file and any invoice by search, open details and share the invoice PDF.
2. Counts and totals match the web app for the same filters on staging data.
3. No MVP screen can change data.
4. Sign-out leaves no tokens, cached responses or PDFs on the device.
5. The app refuses to run against a cleartext or non-allow-listed API URL in release builds.
