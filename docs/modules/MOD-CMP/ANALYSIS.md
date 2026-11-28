# MOD-CMP — Compliance — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

First of the three modules built together on the owner's word ("do all remaining modules together without my permission of phases one by one"). Sources: DSA-Web `Compliance.tsx`, `server/routes/compliance.ts`, `services/complianceService.ts`, `src/utils/complianceConfig.ts`.

## Web behaviour

"Compliance" (subtitle: Repository of TDS, GST and ITR filings with upload and verification status). Tabs **TDS · GST · ITR**, firm select, financial-year select (previous, current and next; not for ITR), Refresh.

- **TDS**: months of the financial year x TDS returns / TDS challan / TDS working.
- **GST**: months x GSTR-1 / GSTR-3B / GSTR-2A, 2B / GST working, then the annual filings (GSTR-9, GSTR-9C).
- **ITR**: documents (ITR-V, Computation, P&L / BS, Audit Report, 26AS, AIS & TIS, Tax Payment Challan) x eight assessment years, newest first.
- Each cell: **Upload** when empty; otherwise an Uploaded / Verified badge with View, Verify and Delete. The Tax Payment Challan cell keeps every upload ("Add Multiple").
- Footnote: PDF files only (max 15 MB); delete a document to upload a new one.

## Backend (no change needed)

`GET /api/compliance/documents?firm_id=&fy=`, `POST` (multipart `file`, `firm_id`, `fy`, `category`, `document_type`, `period`), `GET .../:id/file`, `PUT .../:id/verify`, `DELETE .../:id`. The server validates the slot, PDF type and 15 MB; only a Superadmin may verify, and only a Superadmin may delete a verified document.

## Decisions and conflicts for the owner

1. **File upload is now in the app** (owner decision: "Yes, add it"): the system file picker, a multipart part `{uri, name, type}`, no new library. One shared helper (`src/lib/upload.ts`) is used by Compliance, Banking and the commission invoice.
2. **Verify and Delete are always shown.** The web hides Verify for non-Superadmins and Delete for verified documents; the app has no login yet (owner: wait for login), so the server's own 403 message is shown instead. When login is built the buttons can be hidden by role like the web.
3. **View** opens the PDF through the share sheet (the approved PDF approach).
4. The slot configuration (`config.ts`) is a copy of the web's shared file and is pinned by tests; the financial-year helpers are tested against dates.
5. Drag and drop and the hover tooltip with who uploaded / verified are web-only; not on a phone.

## Build (DRY)

`src/api/compliance.ts`, `src/lib/upload.ts` (picker + checks), `src/features/compliance/{config,slots,ComplianceScreen}`; shared `ScrollTable`, `Segments`, `SelectField`, `AlertBar`, `StateView`, `downloadAndSharePdf`; More entry and route.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Header, tabs, month rows, document columns and footnote in the web wording | automated |
| Server asked with the chosen firm and financial year; ITR asks for eight years | automated |
| Upload (fields as the web), picker message, cancel, server message, "Document uploaded." | automated |
| Challan cell keeps adding ("Add Multiple") | automated |
| View through the share flow and its failure message | automated |
| Verify and remove verification; delete asks first, "Document removed.", server 403 message | automated |
| 5xx generic message with retry; More entry opens the screen | automated |
| Slot configuration and financial-year helpers match the web | automated |
| Picker on a real device, real PDF upload and view, visual match | **Owner only, Not verified** |
