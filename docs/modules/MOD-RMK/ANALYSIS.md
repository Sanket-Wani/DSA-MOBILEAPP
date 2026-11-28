# MOD-RMK — Invoice Remarks and Sub-commission — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

Third of the three modules built together. Sources: DSA-Web `InvoiceRemarks.tsx`, `SubCommission.tsx`, `InvoiceViewer.tsx`, `Accounts.tsx` (row expansion), `RecipientNameInput.tsx`, `utils/commission.ts`, `utils/receivables.ts`, `server/routes/invoices.ts` (remarks, credits), `server/routes/commissions.ts`.

## Web behaviour

**Remarks page of an invoice** (View Invoices viewer page 2, and the expanded Accounts row):
- **Billing Info**: TV, GST, Bill Total, and status chips (Pending / Partial / Received) for TV, SGST and CGST (or IGST) and TDS; a note when more is received than is receivable.
- **Amount Credited**: receipts with Amount, Date, Bank, Ref Code; saved as they are entered; the ref code links the receipt to a bank transaction (match line and amount warning); Add, Remove; total received.
- **Sub Commission**: entries, each with the uploaded commission invoice (Upload, View, Delete), **Paid To** (saved recipient or new name with PAN and GST), **Commission %** on TV or TV-TDS, **Payable** (commission, TDS 2% or 10%, GST 18% for a GST holder, net) and **Paid** entries (date, amount, bank, mode, remark; at least three), Net Paid, Add Commission, delete entry.

## Backend (no change needed)

`GET /api/invoices/:id/remarks`, `POST /api/invoices/:id/credits`, `PUT`/`DELETE /api/invoices/credits/:id`, `GET /api/receiving-accounts`, and `/api/commissions/*` (recipients, entries per invoice, payments, file upload and delete). The invoice TDS-rate endpoint is not used by these screens.

## Where it appears in the app

- **Invoices > View Invoices**: the row still opens the invoice PDF (unchanged); a new **Remarks** button on each row opens the web's viewer: "1 Invoice" (Open invoice PDF through the share sheet) and "2 Remarks".
- **Home > Accounts**: tapping a row opens the same Remarks content in a full-screen sheet with **Save Ledger Details** and **Close** (both refresh the row status, as the web does).

## Decisions and conflicts for the owner

1. **Receivable allocation and commission are computed in the client**, as in the web (CLAUDE.md section 7 says the client does not compute GST, TDS, commission or receivable allocation; the server sends only the entries). The web functions were copied (`computeReceivables`, `computeCommission`) and compared with the web's own code on 5,000 random cases each: 0 differences. The Accounts status uses the same receivables code. This needs a DSA-Web change to move to the server; say so if wanted.
2. **Sub-commission entries create payment rows on open** (up to three per entry), exactly as the web does. Opening an invoice with entries therefore writes to the live database.
3. **Commission invoice**: PDF, PNG or JPG up to 10 MB via the shared picker; View shares the file with the right type. Uploads and deletes are real.
4. The web's hover remark tip is shown as the remark text under the payment line; Paid To suggestions are an inline list under the Name field; the firm logo shows when the server has one.
5. A second save of the same credit row while one is running waits and then re-saves the latest values, so a fast blur cannot create a duplicate credit.
6. Date fields are typed (dd/mm/yyyy), as elsewhere in the app.

## Build (DRY)

`src/api/remarks.ts`, `src/features/remarks/{commission,logic,InvoiceRemarks,SubCommission,RemarksModal}`, `src/features/invoices/InvoiceViewer.tsx`, `computeReceivables` extended with the fields the Remarks page needs (existing callers unchanged), `src/lib/upload.ts` (`pickCommissionFile`), `src/lib/pdf.ts` (`downloadAndShareFile`, `sharedTypeOf`). `TextField` now passes blur, focus and multiline through.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Billing totals and chips (SGST/CGST or IGST), excess note, header rules | automated |
| Credits: local draft until positive, save on blur, date, bank, ref code match and warning, server message, remove, add | automated |
| Allocation order and pro-rata GST; commission formulas | automated, plus comparison with the web code (5,000 cases, 0 differences) |
| Sub-commission: add entry with three payment rows, percentage, basis, TDS section, recipient link, new recipient with PAN, server message | automated |
| Payments (amount, mode, remark, read and edit); delete offered only beyond three | automated |
| Commission invoice upload, view, delete, picker message; delete entry asks first | automated |
| View Invoices viewer (Remarks, Invoice page, back, row PDF unchanged); Accounts row sheet (Save, Close, failure) | automated |
| Keyboard behaviour on a phone, pickers, real data, visual match | **Owner only, Not verified** |
