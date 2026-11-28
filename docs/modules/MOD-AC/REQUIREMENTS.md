# MOD-AC — Requirements, Plan, Acceptance

| ID | Requirement |
| -- | ----------- |
| AC-01 | Home tab shows a two-card switch: File Logged-in (default) and Accounts. |
| AC-02 | Accounts toolbar: search (firm, company, trade name, client, GSTIN, invoice number, year, month name) and Firm filter (All Firms + firms), "Clear". |
| AC-03 | Row per invoice: Firm; "Month Year"; company (or trade name) with "Client:" and "GSTN:" ("Unregistered" for blank, URP, Unregistered); Invoice Amount (whole rupees, en-IN) with status badge; Invoice Date (dd Mon yyyy). Tint and left bar by status. |
| AC-04 | Status = web rule via a pure `computeReceivables` port: received <= 0 Pending; value and GST both green Complete; else Partial. TDS rate default 2. |
| AC-05 | Loading, empty (web wording), error with retry. |

Plan: `src/api/accounts.ts` (Zod), `src/features/accounts/{receivables.ts,hooks.ts,AccountsScreen.tsx,AccountRow.tsx}`, `DashboardScreen` (segment switch) as the Home route.

Acceptance: AC-A1 receivables parity cases (Pending / Partial / Complete, TDS 2 %, excess); AC-A2 list, search, firm filter and badges render; AC-A3 empty and error states; AC-A4 the Home switch keeps File Logged-in unchanged; AC-A5 visual match and live data on a device: **owner only, Not verified**.
