# MOD-IN — Invoices (Create New Invoice, View Invoices) — Analysis

Owner request 2026-11-27: build the web's Invoices module (two reference screenshots of Create New Invoice, one of View Invoices) in the app, "exactly the same UI, working with the backend and database", DRY, no side effects. Sources read (read-only): DSA-Web `Invoices.tsx`, `CreateInvoices.tsx`, `InvoiceViewer.tsx`, `FileAutocompleteInput.tsx`, `utils/numberToWords.ts`, `server/routes/invoices.ts`, `masterData.ts` (`/firms`, `/tax-rates`, `/tax-rates/calculate`), `services/taxService.ts`, types; the live server (read-only GET checks).

## Web behaviour

| Tab | Behaviour |
| --- | --- |
| Create New Invoice | A tax-invoice "sheet": Invoice No. (read-only "(Auto-generated on Save)"), Date, **File Ref** (search of approved files: `GET /api/files?status=Disburse,Sanction,Approved&limit=100`, filtered by id / company / client / product / bank), **RCM** No/Yes, Supplier (firm dropdown + address, email/web, GSTN, CIN), Buyer (company, contact, email, GSTN — filled from the file), Particulars table (SAC description, SAC `997159`, Taxable Value), Case table (Case Sourced, Loan Account No.*, MCF No.*, Product, Disbursed Amount*), Sub-total, CGST/SGST **or** IGST, Grand total, Amount in Words, firm bank details, "For firm / Authorized Signatory", footer, **Save Invoice**. After saving it turns read-only with the saved number, a success bar, **New Invoice** and **Download Invoice PDF**. |
| View Invoices | Filters: Firm (from the loaded invoices), Date from, Date to, Buyer search; refresh; "N invoices (of M)"; table Invoice No. / Date / Firm / Buyer (+contact) / Taxable Value / GST / Total, newest first, 15 per page. Row click opens a viewer: page 1 the invoice PDF, page 2 Remarks (receivables, TDS rate, credits). |

## Backend contract (no change needed)

- `GET /api/invoices` returns all invoices (the web filters, sorts and pages them client-side).
- `GET /api/invoices/lookup/:fileId` returns `{ file, existingInvoices, suggestedDisbursementAmount }` (400 if the file is not Sanction / Disburse / Approved).
- `POST /api/invoices` body `{ firm_id, file_id, loan_account_no, mcf_no, disbursement_amount, sac, amount, invoice_date, reverse_charge }` returns `{ message, invoice }`. **The server issues the invoice number and computes GST**; buyer and case fields are **not** sent (taken from the file).
- `POST /api/tax-rates/calculate` `{ amount, sac, firm_id, client_gstin, reverse_charge }` returns `{ calculation }` (the server's GST rule: client GSTIN state code equals the firm's gives CGST+SGST, otherwise IGST; RCM gives 0).
- `GET /api/invoices/:id/pdf` returns the PDF (attachment).
- `GET /api/firms` returns firm details (gstin, address, bank fields). Auth is a pass-through today.

## Findings that shape the build

1. **Thin client.** GST, numbering and totals come from the server. The web has a client-side GST fallback if the calculate call fails; the app does **not** copy it (CLAUDE.md section 7) and shows the server's error instead.
2. **Buyer, Case Sourced and Product are never saved by the web** (the POST does not send them). The app shows them read-only so an edit that would be silently dropped is not offered.
3. **Amount in Words** is a display formatter of the server's grand total (port of `numberToWordsIndian`, with tests).
4. **PDF.** An in-app PDF renderer is out of scope (CLAUDE.md section 6); the invoice PDF is downloaded to the cache and opened with the share sheet (`expo-file-system` + `expo-sharing`, already installed).
5. **Remarks page** (receivables, TDS rate, credits, sub-commission) is a separate feature with writes; not in the screenshots; **not built**. Tapping an invoice therefore opens its PDF.
6. **Date inputs.** No date-picker library is in the approved list, so dates are typed as `dd/mm/yyyy` (validated).
7. **Logos.** The firm logos live in the web's `public/assets`; copies are added to the app's `assets/` (read-only copy from DSA-Web).
8. Navigation: a new bottom tab **Invoices** (CLAUDE.md allows later modules to add their tabs), with a Create / View switch at the top.

## Not verifiable here

Live behaviour of POST on real data (the app creates real invoices on the live server); device rendering; PDF share on a device.
