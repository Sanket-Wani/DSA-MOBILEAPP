# MOD-IN — Acceptance Criteria

| ID | Criterion | Evidence |
| -- | --------- | -------- |
| AC-IN-1 | Tab bar is Home, Telecalling, Invoices; Invoices opens on Create New Invoice. | automated |
| AC-IN-2 | Selecting an approved file fills buyer, product, case, disbursed amount, loan account and MCF as IN-03; lookup errors are shown. | automated |
| AC-IN-3 | Totals use the server calculation (request body asserted); CGST+SGST vs IGST follows the response; RCM sends `reverse_charge`; no client GST fallback. | automated |
| AC-IN-4 | Save is disabled until valid; POST body equals the web's; success shows number and total; sheet is read-only; New Invoice resets. | automated |
| AC-IN-5 | Server errors: 400 text kept, 5xx generic. | automated |
| AC-IN-6 | Amount in Words matches the web util on the same inputs. | automated |
| AC-IN-7 | View list filters (firm, dates, buyer), sort, count text and 15-per-page pagination as the web. | automated |
| AC-IN-8 | Row tap downloads the PDF and opens the share sheet; failure message. | automated (mocked) |
| AC-IN-9 | `npm run check`, `expo export`, audit. | executed commands |
| AC-IN-10 | Visual match with the screenshots; PDF share and POST on a device against the live server. | **Owner only, Not verified** |
