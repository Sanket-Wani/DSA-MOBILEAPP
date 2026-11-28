# Remaining web modules — inventory and proposed order (proposal, 2026-11-27)

Status: **proposal for the owner's decision.** It does not change the roadmap or start any unit. Sources: DSA-Web `Sidebar.tsx`, `App.tsx`, `src/modules/*`, `server/routes/*`, and the live site `https://dsa.143.244.131.15.nip.io/` (viewed read-only).

## Already built in the app

Dashboard (File Logged-in, Accounts), Telecalling, Invoices (Create, View). Awaiting Gate B approval: foundation, MOD-TC, MOD-FL, MOD-IN, MOD-AC.

## Remaining (the web sidebar, plus features hidden inside built modules)

| # | Module | Web size | Backend | Writes | Uploads | Rule conflicts / notes |
| - | ------ | -------- | ------- | ------ | ------- | ---------------------- |
| 1 | **GST report** | 283 lines | `GET /api/reports/gst` (firm, month, year) + firms | none | none | Read-only. Safest. |
| 2 | **TDS report** | 269 | `GET /api/reports/tds` + firms | none | none | Read-only. Same shape as GST. |
| 3 | **P&L statement** | 316 | `GET /api/pnl`, `PUT /api/pnl/folders/:id` | folder edit | none | Mostly read; one small write. Server computes the figures. |
| 4 | **Banking** (accounts grid, holders, transactions) | 1,362 + 584 | accounts, account-holders, transactions, remarks, ledger head, invoice link/suggestions | add bank, add holder, edit remarks, ledger head, link invoice | **bank statement PDF** (server parses it with Python) | The statement upload is a file upload (deferred in CLAUDE.md section 6). The grid and transaction views can be built read-only first. |
| 5 | **Compliance** | 410 | `/api/compliance/documents` list, verify, delete, view file | verify, delete | **PDF upload (15 MB)**, view PDF | File upload deferred; viewing a PDF uses the share sheet (approved). |
| 6 | **Settings** (superadmin) | 283 | `/api/settings/banks` CRUD, account holders | add / edit / delete banks | none | Superadmin-only; the app has no login yet. |
| 7 | **Users** (superadmin) | 467 | `/api/users` list, create, status, delete | create, activate, delete users | none | Superadmin-only; user administration without login. |
| 8 | **Invoice Remarks + Sub-commission** (inside View Invoices and the Accounts row) | 263 + 503 | credits, TDS rate, commissions, payments, recipients | many | **commission invoice file** | Heavy; also changes what a tapped invoice / Accounts row does. |

## Rules that bear on this (CLAUDE.md)

- One unit at a time, each with its analysis, plan and acceptance criteria, and your Gate B check. Nothing is marked Approved except by you.
- **File upload, in-app PDF renderer and auth are deferred** unless you add them to the roadmap. Modules 4, 5 and 8 include uploads; 6 and 7 are superadmin-only.
- **Thin client:** figures come from the server. Reports and P&L are server-computed, so they fit. (Accounts status is the one place the web computes in the browser; you decide that separately.)
- No change to DSA-Web, and every write goes to whichever server the app points at (currently the live one).

## Proposed order and pace

1. GST report → 2. TDS report → 3. P&L → 4. Banking (read: accounts grid, holders, transactions) → 5. Settings → 6. Users → 7. Compliance (list, verify, delete, view) → 8. Uploads (bank statement, compliance PDF) → 9. Invoice Remarks and sub-commission.

Each unit gets: analysis from the web code and the live site, a short plan with the screenshots-equivalent decisions, build, tests (fake backend, parity checks for any ported formatting), and a completion report. I would build them in this order, stopping after each for your check, reusing the shared pieces (`src/design/compact`: search, filters, tables, pagination, alerts, dropdowns, segments; `pdf.ts`, `dateInput.ts`, API client, fake test backend).

## Owner decisions (2026-11-27)

1. File upload: **added to the roadmap** (file picker + multipart, no new library).
2. Users and Settings: **wait for login**.
3. Pace: **one module at a time**, starting with the GST report; the owner checks after each.
4. Data: **keep the live server** (writes are real; test with clearly named records).

## Decisions that were needed

1. **File upload:** add it to the roadmap (pick a PDF with the file picker already used by Telecalling, send it as multipart; no new library)? Needed for Banking statements, Compliance and commission invoices.
2. **Superadmin screens (Users, Settings):** build now (the web currently treats everyone as superadmin) or wait until login exists?
3. **Pace:** one module per round with your check each time (recommended), or several before each check?
4. **Data:** keep testing against the live server (real writes) or first set up a staging copy?
