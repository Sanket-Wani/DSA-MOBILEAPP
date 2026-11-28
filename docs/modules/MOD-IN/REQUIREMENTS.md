# MOD-IN — Requirements

| ID | Requirement |
| -- | ----------- |
| IN-01 | New bottom tab **Invoices** with a two-segment switch: Create New Invoice / View Invoices. |
| IN-02 | Create: Invoice No. shows "(Auto-generated on Save)"; Date (typed dd/mm/yyyy, default today); File Ref search over approved files (id, company, client, product, bank), placeholder "Select approved account"; RCM No/Yes. |
| IN-03 | Selecting a file calls `lookup`, fills Buyer (company, contact, email, GSTN), Product, Case Sourced (file source, default "Urban Money"), Disbursed Amount (suggested), Loan Account No. (`LN-<code or number>`) and MCF No. (`MCF-<number>`) if empty. Lookup errors are shown. |
| IN-04 | Supplier: firm dropdown (default first firm) with address, email/web, GSTN, CIN (Mavin only) exactly as the web. |
| IN-05 | Particulars: SAC description from `/tax-rates` (998311 / fallback text as web), SAC `997159`, Taxable Value; Loan Account No.*, MCF No.* and Disbursed Amount* editable; Case Sourced and Product read-only. |
| IN-06 | Totals come from `POST /api/tax-rates/calculate` (debounced) for taxable > 0: Sub-total, CGST/SGST or IGST with rates, Grand total; Amount in Words; Indian grouping, whole rupees as the web. Server errors are shown; there is no client GST fallback. |
| IN-07 | Bank details, "For firm / Authorized Signatory" and the footer as the web, from the firm record (web defaults when a field is missing). Mavin or Vinayak logo. |
| IN-08 | Save is enabled only when the web's validity rule holds; posts the web payload; on success shows "Invoice <no> saved into database!" with the grand total, the sheet becomes read-only showing the number, **New Invoice** resets, **Download Invoice PDF** opens the PDF. 400/409/422 messages are shown; 5xx generic. |
| IN-09 | View: filters Firm (from loaded invoices), Date from, Date to, Buyer search, Clear, Refresh; "N invoice(s) (of M)"; rows newest first (date, then number), 15 per page with the shared pagination; columns as the web; empty texts as the web. |
| IN-10 | Tapping a row downloads the invoice PDF to the cache and opens the share sheet; failures show a message. |
| IN-11 | Loading, empty, error and offline states; no PII in logs. |
