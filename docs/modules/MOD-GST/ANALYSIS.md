# MOD-GST — GST report — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

First unit of the remaining-modules plan (`docs/roadmap/REMAINING_MODULES_PROPOSAL.md`), started on the owner's instruction. Sources: DSA-Web `GSTReport.tsx`, `server/routes/reports.ts`, the live site (viewed read-only, including a generated November report).

## Web behaviour

Title "GST report" and subtitle; a panel with **Firm** (default first firm), **Month** (`01 - January` ... `12 - December`, default current), **Year** (2024 to 2027, default current) and **View Report**; after a search: three cards (Total Taxable Value; Total GST Billed with "CGST | SGST | IGST"; Total GST Collected in green), or the empty panel "No matching GST records found". When there are rows, **Export to Excel** (top) and **Export in Excel Format** (beside View Report) write an .xlsx with 13 columns and a TOTAL row. The on-screen view shows only the cards; the rows exist for the export.

## Backend (no change needed)

`GET /api/reports/gst?firm_id&year&month` returns `{ records, summary }`; the **server computes the totals**, so the app only displays them (thin-client rule respected). 400 with a message when a filter is missing.

## Decisions

1. **Export is CSV, not .xlsx.** Writing .xlsx needs a library that is not in the approved list (the web's `xlsx` has unfixed high-severity advisories). The app writes a CSV with the same 13 columns, the same fallbacks ("Unregistered", "—") and a TOTAL row, with a byte-order mark so Excel opens it correctly, and opens the share sheet. Say so if you want true .xlsx and I will propose a library.
2. **Navigation:** the web sidebar's remaining modules go under a new **More** tab (a list of modules, each opening as a screen with a back button). One registry (`src/features/more/modules.ts`) and one route group (`src/app/(tabs)/more/`); every later module adds one entry.
3. **Shared on purpose:** `MonthlyReportScreen` takes a small config (title, loader, cards, empty text, CSV rows), so the TDS report is a config file plus an API function. `shareTextFile` (new `src/lib/shareFile.ts`) is now also used by Telecalling's sample download.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Filters, defaults and labels as the web | automated |
| View Report asks the server with firm, year, month; cards show the server totals in en-IN grouping | automated |
| Empty text; 400 message kept; 5xx generic | automated |
| Both export buttons share a CSV with the web columns, fallbacks, TOTAL row, file name `GST_Report_<firm>_<year>_M<month>.csv`; a failed share shows a message | automated |
| More tab lists GST report and opens it; tab bar Home, Telecalling, Invoices, More | automated |
| `npm run check` | 31 suites, 481 tests passed |
| Visual match; share sheet and Excel opening the CSV; real data | **Owner only, Not verified** |
