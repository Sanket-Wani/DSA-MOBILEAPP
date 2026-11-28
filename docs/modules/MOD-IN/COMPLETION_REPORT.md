# MOD-IN and MOD-AC — Completion Report (2026-11-27)

Status: **implemented and automatically tested; awaiting the owner's device and live-data verification and Gate B approval. Not Approved.**

## Delivered

- **Invoices tab** (new bottom tab) with **Create New Invoice** and **View Invoices**.
  - Create: the tax-invoice sheet; File Ref search of approved accounts; RCM; supplier by firm (address, contact, GSTN, CIN, bank details, logo); buyer filled from the file; Loan Account / MCF / Disbursed Amount; SAC and Taxable Value; **Sub-total, CGST+SGST or IGST and Grand total from the server's calculation**; Amount in Words; Save (web payload) then read-only with the server-issued number, New Invoice and Download Invoice PDF.
  - View: Firm, Date from / to and Buyer filters, Clear, Refresh, "N invoices (of M)", the web's columns, newest first, 15 per page; tapping a row downloads the PDF and opens the share sheet.
- **Dashboard (Home tab)**: File Logged-in and **Accounts** cards. Accounts: search, Firm filter, the five web columns with Pending / Partial / Complete badges and status tint.
- DRY: shared `src/design/compact` (Pagination, AlertBar, SelectField, TextField, SearchBox, Segments, ScrollTable, DateField) is used by File Logged-in, Invoices and Accounts; one `pdf.ts`, one `dateInput.ts`, one `numberToWords.ts`; the fake backend used by tests serves all three modules.
- Tests: 469 pass in total (logic, API, PDF helper, screens). `numberToWordsIndian` and the receivables status were compared with the web functions on 3,000 and 20,000 random inputs: 0 differences.

## Decisions and conflicts for the owner

1. **Status is computed in the client** (Accounts), copied from the web, because the server sends the inputs but no status. CLAUDE.md section 7 forbids client receivable allocation; there is no other way to show the pictured badge. Please confirm, or ask for a DSA-Web change.
2. **No client GST fallback.** The web falls back to its own GST maths if the server call fails; the app shows the server's error and keeps Save disabled.
3. **Buyer, Case Sourced and Product are read-only** in the app: the web lets you edit them but never sends them.
4. **Not built:** the invoice Remarks page (receivables, TDS rate, credits, sub-commission), the Accounts row expansion ("Save Ledger Details"), an in-app PDF viewer. Not in the screenshots; they write data.
5. **Dates are typed** (dd/mm/yyyy); no date-picker library is in the approved list.
6. **Writes go to the live server** when the app is pointed at it: creating an invoice creates a real invoice and a ledger row. Test with a clearly named record.
7. Firm logos (1.5 MB) were copied from DSA-Web `public/assets` into the app.

## Template layout change (owner request, 2026-11-27)

The Create Invoice sheet was re-laid out to follow the web template instead of one long stacked form: header (badge + logo), TAX INVOICE, **Invoice No./Date beside File Ref/RCM**, **Supplier beside Buyer**, the **PARTICULARS | SAC | AMOUNT table** with the totals under it (labels right-aligned, values in the AMOUNT column), Amount in Words, the **bank box beside the signatory**, and the footer. Building blocks live in `src/features/invoices/InvoiceSheet.tsx`; the shared fields gained a `dense` option for the narrow SAC and AMOUNT columns. Behaviour, fields and requests are unchanged (469 tests pass). Phone adaptations: labels sit above fields (floating labels) instead of beside them; the loan-particulars rows put the grey label over its value; the Buyer company field is labelled "Buyer Company Name" (the web's longer hint text does not fit). Not verified on a device.

## Unverified

Visual match with the screenshots; PDF download and share on a device; creating an invoice against the live server; TalkBack / VoiceOver.
