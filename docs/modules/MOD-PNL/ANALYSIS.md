# MOD-PNL — Profit & Loss statement — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

Third unit of the remaining-modules plan, started on the owner's word ("Looks right, do P&L"). Sources: DSA-Web `PnLStatement.tsx`, `server/routes/pnl.ts`, the live site's P&L menu entry.

## Web behaviour

"Profit & Loss Statement", subtitle `FY 2026-27 · Apr 2026 – Mar 2027 · Amounts in INR`. Controls: financial-year picker (the years that have invoice or bank data, always including the current one), **Annual / Quarterly / Monthly** columns, **Ledger mapping**, **Export**, Refresh. Four tiles (Total Revenue with invoice count; Gross Profit margin; Operating Expenses as a share of revenue; Net Profit with a Profit / Loss tag). An amber notice when bank transactions have no ledger head. The statement table: Revenue (commission income per firm), Direct Costs (sub-commission), Gross Profit, Operating Expenses, Operating Profit, Other Income, **Net Profit**; folder lines expand to their ledger heads; annual view adds "% of Revenue". Negatives in brackets, zero as a dash. A memo table (GST charged, TDS receivable, TDS on sub-commission). **Ledger mapping** lists each master ledger folder with Expense / Income / Exclude.

## Backend (no change needed)

`GET /api/pnl?fy=` returns the 12 monthly values of every line (revenue, direct costs, operating expenses, other income), the memo figures, the uncategorised summary and the folder list. `PUT /api/pnl/folders/:id { category }` classifies a folder (400 for an invalid category, 404 if not found).

## Decisions and conflicts for the owner

1. **The subtotals are computed in the client, as in the web.** The server sends the lines; Total Revenue, Gross Profit, Operating Profit, Net Profit, the quarter and month buckets, the margins and the tile figures are summed in the web's browser. CLAUDE.md section 7 forbids client-side P&L aggregation, and no server value exists for them. As with the Accounts status, the web logic was copied exactly (`src/features/pnl/pnl.ts`) and its output was compared with the web's own code on 1,206 random statements and views, including the export rows: 0 differences. Say so if you want this changed (it would need a DSA-Web change).
2. **Export is CSV** (no approved .xlsx library): the web's layout (title, units, header, rows with indented children, Total and % of Revenue) shared through the share sheet.
3. **Ledger mapping writes** (one `PUT` per change, to the live server); the table refreshes after each change.
4. Table: the period columns scroll sideways (the web table is wider than a phone); folder lines expand by tapping the line.
5. The ledger mapping opens as a bottom sheet with the web's help text.

## Build (DRY)

`src/api/pnl.ts` (recursive Zod line schema), `src/features/pnl/{pnl.ts,PnlScreen.tsx}`, new shared `Pills` (segmented choice) in `src/design/compact`, `ScrollTable`, `SelectField`, `AlertBar`, `StateView`, `Sheet`, `shareTextFile` and the CSV helper reused; More entry and route.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Header, subtitle, tiles, notice, memo, rows in the web order and wording | automated |
| Annual / Quarterly / Monthly columns; "% of Revenue" only in Annual; expand / collapse folder lines | automated |
| Financial-year change asks the server with `fy`; refresh | automated |
| Ledger mapping: help text, categories, `PUT` body, refresh, no request for the current choice; server error shown; empty text | automated |
| Export file `PnL_FY_<label>_<view>.csv` with the web layout; share failure message | automated |
| Logic parity with the web's code (figures, rows, columns, export rows, formatting) | executed comparison, 0 differences |
| 5xx generic message with retry; More entry opens the screen | automated |
| Visual match; share sheet and Excel opening the CSV; real data | **Owner only, Not verified** |
