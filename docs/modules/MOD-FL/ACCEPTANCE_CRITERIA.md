# MOD-FL — Acceptance Criteria

| ID | Criterion | Evidence kind |
| -- | --------- | ------------- |
| AC-01 | Home tab renders the File Logged-in screen; tab bar is still Home · Telecalling. | automated |
| AC-02 | List requests send `limit=10&status=All` plus search / firm / bank / page; Disburse rows are hidden. | automated (mock) |
| AC-03 | Card shows every block of R-05 with the web's fallbacks ("Unregistered", hyphen-less id, "(code)", "Source:"). | automated |
| AC-04 | Loading, empty, error+retry and offline states exist. | automated |
| AC-05 | Pagination text and controls match R-06; hidden for one page. | automated |
| AC-06 | New File Entry opens the form with the defaults of R-08; id preview is fetched and shown; button toggles to "Close Entry Form". | automated |
| AC-07 | Validation lists missing fields exactly as the web; nothing is sent while invalid. | automated |
| AC-08 | Create sends the web payload (incl. `status: WIP (Work in Progress)`, bank array); success message variants; list refreshed. | automated |
| AC-09 | Edit loads the record in place, shows "Update" and "Delete File", preserves hidden fields in the PUT body. | automated |
| AC-10 | Delete asks first, then calls DELETE and shows the message. | automated |
| AC-11 | Server 409/422 text is shown; 5xx shows a generic message, never raw text. | automated |
| AC-12 | Log in button opens one note at a time; colour follows R-16. | automated |
| AC-13 | Six titles, status dots and active state follow the pure status rules (R-22), covered by unit tests incl. Documents-all-ticked and Sanction both-amounts rules. | automated |
| AC-14 | Documents, PD/Legal/Valuation, Login and Sanction panels behave per R-18…R-21 (add/remove co-borrower, add/remove query, Completed, amount grouping, sub-tabs). | automated |
| AC-15 | No note data is sent over the network. | automated |
| AC-16 | Disbursement button is shown and disabled. | automated |
| AC-17 | `npm run check` passes (typecheck, lint, prettier, jest + coverage thresholds); `expo export` for both platforms succeeds; `npm audit --audit-level=high` clean; dev-server manifest and bundles served. | executed commands |
| AC-18 | Visual match with the five screenshots on a phone. | **Owner only — Not verified by Claude** |
| AC-19 | Behaviour against a live DSA-Web backend. | **Not verified** (no backend available) |
