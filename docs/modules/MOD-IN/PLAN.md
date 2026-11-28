# MOD-IN — Plan

```
src/api/invoices.ts       list / lookup / create / pdf path (Zod)
src/api/taxRates.ts       tax rates list + calculate (Zod)
src/api/files.ts          + listInvoiceableFiles (status=Disburse,Sanction,Approved)
src/api/masterData.ts     FirmSchema extended (gstin, address, bank fields; optional)
src/lib/numberToWords.ts  port of numberToWordsIndian (+ tests)
src/lib/pdf.ts            downloadAndShare(path, filename), shared by Invoices
src/lib/dateInput.ts      parse/format dd/mm/yyyy (shared with the disbursement date entry)
src/design/compact/       shared compact UI moved out of fileLoggedIn: Pagination, AlertBar, SelectField, FloatField, layout/palette subset
src/features/invoices/    InvoicesScreen (segments), CreateInvoice, ViewInvoices, invoiceForm.ts (pure), hooks.ts
src/app/(tabs)/invoices.tsx   thin route
assets/                   mavin_credit_logo.png, vinayak_associates_logo.png (copied from DSA-Web)
```

Order: shared moves (existing tests must keep passing) -> API + pure logic + tests -> View Invoices -> Create Invoice -> tab wiring and navigation test -> verify.
Decisions D1-D8 are the numbered findings in ANALYSIS; the owner may overrule them at Gate B.
