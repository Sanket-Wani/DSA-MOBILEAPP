# MOD-FL — Requirements

Each requirement is traceable to the web source or a screenshot. "W" = web code, "S" = owner screenshot.

| ID | Requirement | Source |
| -- | ----------- | ------ |
| R-01 | Home tab shows the File Logged-in screen (title "File Logged-in"). Tabs stay Home · Telecalling. | owner request |
| R-02 | Search box ("Search file ID, client, product, bank..."), debounced 200 ms, resets to page 1; "Clear" shown when non-empty. | W |
| R-03 | Firm filter (All Firms + firms) and Bank filter (All Banks + banks); each resets to page 1. | W |
| R-04 | List request: `limit=10`, `status=All`, `firm_id`, `bank_id`, `search`, `page`; rows with status `Disburse` are hidden. | W |
| R-05 | Card per file with the web's blocks: Edit; product / date / id (hyphens removed); company / "Client: " / "GSTN: " or "Unregistered"; firm (+ " (code)") / sales member / "Source: "; bank / manager; Log in + Disbursement buttons. | W S |
| R-06 | Pagination "Showing a to b of n records" with previous / next / page numbers (first, last, current ±1); hidden when one page. | W |
| R-07 | Loading, empty ("No file records found" + the web's two hints), error (with retry) and offline states. | CLAUDE.md §8 |
| R-08 | "New File Entry" toggles the form ("Close Entry Form"); default product/firm/sales/bank = first of each; date = today; File id from `preview-id` (re-fetched when product or bank count changes; web's fallback text on failure). | W S |
| R-09 | Form fields, labels and order as in §1 of the analysis; GSTN max 15, upper-case; Date and File id read-only. | W S |
| R-10 | Banks: one row minimum; **Add Bank** on the last row; **Remove** on rows after the first. | W |
| R-11 | Required: Company Name, Client Name, Product, Firm, Sales Member, Code, and per bank selection + manager. Message: "Please fill in required fields: …" (web wording, "Bank n" labels when several banks). | W |
| R-12 | Create → `POST /api/files`; success message "File "<id>" created successfully." or "Successfully created n individual file records: ids". Update → `PUT`, "File "<id>" updated successfully.". List refreshes, form closes. Server 409/422 text is shown; 5xx shows a generic message. | W |
| R-13 | Edit: Edit button loads `GET /api/files/:id`, fills the form in place of the card ("Editing" tag, blue id), button label "Update", **Delete File** present. Tapping Edit again closes it. | W S |
| R-14 | Delete File: confirmation dialog, then `DELETE`, message from the server or `File "<id>" deleted successfully.`. | W |
| R-15 | Success and error banners with Dismiss. | W |
| R-16 | Log in button opens/closes the note; only one note open; red until every title is complete, green when complete (Documents counts only when all its boxes are ticked). | W S |
| R-17 | Six titles with status dot (red incomplete / green complete), active title bold; the first (Documents) is open by default. | W S |
| R-18 | Documents panel: Individual Documents grid (Document column + Borrower + Co-borrowers; Aadhar Card, PAN Card, GSTN), editable names, **+ Add Co-borrower**, remove ×; Product Documents (4) with "Submitted"; query tick table. | W S |
| R-19 | PD / Legal / Valuation panel: numbered queries, "+ Add query" (inline, saved as typed, empty removes), "Document needed? Yes/No", remove ×, **Completed** checkbox. | W |
| R-20 | Login panel: "Login complete" checkbox. | W |
| R-21 | Sanction panel: In-principle / Final sub-tabs; In-principle = queries + "In-principle amount :-"; Final = "Final sanction amount :-" (Indian digit grouping while typing, max web `MAX_SANCTION`). | W |
| R-22 | Status rules exactly as web `rawStageStatus` / `queryStageStatus` / Documents / Sanction. Pure functions, unit-tested. | W |
| R-23 | Disbursement button visible; disabled (no note). | W, analysis §3.4 |
| R-24 | Note data is session-memory only (same as web). No note data is sent to the server. | W |
| R-25 | No raw server error for 5xx; no logging of PII; masked-phone rule not triggered (phone not shown). Touch targets ≥ 44/48 via hit slop. Reduced motion respected (no custom animation used). | CLAUDE.md |

Out of scope (not built): Disbursement pad, Accounts card, file-journey timeline, status dropdown / Disburse popup, quick-add
product / sales / bank dialogs (their handlers exist in the web file but nothing in the screenshots opens them),
keyboard shortcuts, auth.
