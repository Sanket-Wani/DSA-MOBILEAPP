# MOD-TDS — TDS report — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

Second unit of the remaining-modules plan, started on the owner's instruction ("Looks right, do TDS"). Sources: DSA-Web `TDSReport.tsx`, `server/routes/reports.ts` (`/tds`), the live site (the TDS page).

## Web behaviour

Same page as the GST report with TDS wording: "TDS report" and subtitle "Statutory TDS deductions and recovery reconciliation linked to Accounts ledger entries."; Firm / Month / Year / View Report; three cards **Total TDS Deducted**, **TDS Recovered** (green), **TDS Recovery Pending** (amber); empty panel "No matching TDS records found" / "No invoices or TDS entries found for the selected firm and period."; Export to Excel with 8 columns and a TOTAL row (`Invoice Total` 0, `TDS Amount` total, status text `Recovered: INR x | Pending: INR y`).

## Backend (no change needed)

`GET /api/reports/tds?firm_id&year&month` returns `{ records, summary }`; the **server computes** `totalTds`, `totalRecovered` and `totalPending` (so the thin-client rule is respected).

## Build (DRY)

Only a config and an API function were added: `src/features/reports/tds.ts` (cards, empty text, CSV columns), `TdsReportScreen.tsx`, `getTdsReport` in `src/api/reports.ts` (GST and TDS now share one `fetchReport`), a More-tab entry and route. The screen, filters, export button, error and empty handling are the shared `MonthlyReportScreen`; the card component gained a `warning` tone.

As with GST, the export is a **CSV with the web's columns** (no approved .xlsx library) shared through the share sheet.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Title, subtitle, filters, three cards with the server totals in en-IN grouping | automated |
| Server asked with firm, year, month; records and totals read | automated |
| Empty text; export file named `TDS_Report_<firm>_<year>_M<month>.csv` with the 8 web columns, the Unregistered fallback and the TOTAL row | automated |
| More tab lists TDS report and opens it | automated |
| GST report and all earlier modules unchanged | full `npm run check` |
| Visual match; share sheet and Excel opening the CSV; real data | **Owner only, Not verified** |
