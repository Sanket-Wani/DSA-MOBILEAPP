# MOD-FL — File Logged-in (Dashboard) — Analysis

Status: written 2026-11-26 on the owner's instruction ("implement File Logged-in in dashboard… exactly the
reference web UI, no additional stuff, properly analyse, follow DRY"). Read-only inputs: DSA-Web source
(`NewDashboard.tsx`, `NewFileLoggedIn.tsx`, `StageQueries.tsx`, `DocumentCollection.tsx`, `DisbursementPad.tsx`,
`ProductSelect.tsx`, `Pagination.tsx`, `server/routes/files.ts`, `src/types/index.ts`, `src/styles/shell.css`),
audit doc 05, and the owner's five reference screenshots.

## 1. What the web screen is

Dashboard has two cards: **File Logged-in** (default) and Accounts. This unit is File Logged-in only.

| Part | Web behaviour (source of truth) |
| ---- | ------------------------------- |
| Toolbar | Search box (file id, client, product, bank…), Firm filter, Bank filter, **New File Entry** button (turns into "Close Entry Form"). |
| List | Server-paginated, 10 per page, `status=All`; the client additionally drops `Disburse` rows. Per record: Edit button; File (product, date `dd Mon yyyy`, id without hyphens); Client (company, "Client: name", "GSTN: x" or "Unregistered"); Firm (name + "(code)", sales member, "Source: x"); Bank (name, manager); two buttons **Log in** and **Disbursement**. |
| Entry form | Inline row above the list (New) or replacing the record's row (Edit). Fields: Product, Date (read-only), File id (read-only, server preview), Company name, Client name, GSTN (15, upper-case), Firm, Code, Sales member, Case source, one or more Banks (Bank + Bank member, Add Bank / Remove), **Save** (New) / **Update** (Edit), **Delete File** (Edit only). Red banner for validation / server errors. |
| Log in note | Opens under the Log in button. Six titles with a status dot: Documents, Login, PD (Personal Discussion), Legal, Valuation, Sanction. Each opens a panel. |
| Documents panel | "Individual Documents" checklist per person (Borrower, Co-borrower 1..n; name field; **+ Add Co-borrower**; remove ×), then "Product Documents" (4 docs, "Submitted" tag), then the read-only query table (PD / Legal / Valuation / In-principle Sanction) with tick boxes. |
| PD / Legal / Valuation | "Query" list with **+ Add query** (typed inline, "Document needed? Yes/No" switch, remove ×) and a **Completed** checkbox. |
| Login | A single "Login complete" checkbox. |
| Sanction | Sub-tabs In-principle (queries + "In-principle amount") and Final ("Final sanction amount"). |
| Disbursement note | Disbursement pad (not in the owner's screenshots). Button is disabled until a final sanction amount exists. |

## 2. Backend contract (DSA-Web `server/routes/files.ts`) — no change needed

All verified by reading the handlers; **not** exercised against a live backend (see §6).

- `GET /api/files?page&limit&search&status&firm_id&bank_id` → `{ files: FileRecord[], pagination: { total, totalPages, … } }`
- `GET /api/files/:id` → `{ file }` · `GET /api/files/preview-id?productId&count` → `{ fileId, fileIds? }`
- `POST /api/files` → `{ file, files?, count? }` (one file per selected bank) · `PUT /api/files/:id` (full replace) → `{ file }`
- `DELETE /api/files/:id` → `{ success, message }`
- Master data: `GET /api/products | sales-members | banks | firms`.
- Auth middleware is a pass-through today (`requireSuperadmin` calls `next()`), so no token is needed now. A9 auth is approved but not built; the client already sends a Bearer token when one exists.

## 3. Findings that change what can be built (flagged for the owner)

1. **Screenshots vs. web code.** The owner's screenshots show the older "Log in + stage titles" note combined with the
   newer Documents panel (`DocumentCollection`). The newest web (commit `599ee90`) replaces the note with a "file journey"
   timeline. The screenshots were taken as the reference, so the screenshot version is built; the journey is **not**.
2. **Log in note, query, document and sanction data are client-only in the web.** Nothing is sent to or stored by the
   backend (`stageQueries`, `docsByFile`, `disbByFile` are React state). The mobile app mirrors that exactly: the note data is
   **kept in memory for the session and lost on app restart** — same as reloading the web page. Persisting it would need a
   backend change (out of scope, DSA-Web must not be modified).
3. **Writes.** CLAUDE.md §7 says MVP modules MOD-01…06 are read-only; MOD-FL's write status is not defined there, like MOD-TC.
   The screenshots (New File Entry, Edit) require create/update/delete, so the form is built with writes through the web's
   own endpoints. Decision recorded in the roadmap.
4. **Disbursement note** is not in the five screenshots and is a separate feature (pad, dates, lock). Not built; the
   Disbursement button is shown (it is in the list screenshots) and stays disabled. Owner decision needed to build it.
5. **Accounts card** is a separate module; not built. The Home tab shows File Logged-in only.
6. **Statuses.** The form has no status control; new files are created as `WIP (Work in Progress)`; editing keeps the record's
   current status. The web's Disburse popup is unreachable from the form, so it is not built.
7. **Hidden payload fields.** The web sends `client_email`, `client_phone` and each bank's `sanction_loan_amount` without showing
   them. Mobile preserves the loaded values on Update (PUT is full replace) and sends `''`/`0` on create, as the web does.
8. **Thin client.** File ids come from the server (`preview-id`, create response). The note's status colours are the web's
   UI-only derivations over client-only checkboxes, not business calculations.

## 4. Mobile adaptation (necessary, not extra)

A web table cannot exist at 390 px, so each record is a card with the same blocks in the same order; the inline form
opens as a stacked form at the top of the list (New) or in place of the card (Edit); dropdowns open as a bottom sheet;
the note opens under its button with the six titles in a wrapping row and the panel below. Colours, labels, copy,
validation messages and sequencing are the web's.

## 5. Reuse (DRY)

Existing: `getApiClient`, `AppError`, `StateView`, `Card`, `Sheet`, `Button`, `Text`, `Toast`, `formatDate`-style helpers in
`lib/format`, `hitSlopFor`, TanStack Query defaults. New shared code is added once: `src/api/files.ts` + `src/api/masterData.ts`,
and `features/fileLoggedIn/*` (`FloatField`, `SelectField`, one `QueriesPanel` used by PD/Legal/Valuation/In-principle).

## 6. What cannot be verified here

No backend or staging URL is available in this environment, so network behaviour is tested against mocked responses shaped
from the route handlers; live behaviour is **Not verified** until the owner points the app at a running DSA-Web backend.
Android/iOS device rendering is verified only by the owner's phone.
