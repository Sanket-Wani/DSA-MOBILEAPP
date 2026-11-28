# MOD-TC Telecalling — Requirements

> Source of every requirement: the web implementation and the owner's reference screenshots (ANALYSIS.md), plus the owner's instruction (2026-11-26): "follow exactly the same UI as the web reference, do not add additional stuff, keep exactly the same". Nothing here is invented; where a phone forces a change, it is listed in PLAN §2 as an adaptation.

## Scope
In: the Telecalling screen as shown in the web reference: calling queue, upload and sample, search and filter, simulated dialer, call history and logs, in-memory state. Out: real telephony, dialling a number, call recording, any backend or persistence, notifications, authentication, new features not in the web screen.

## Functional requirements

| ID | Requirement |
|---|---|
| R-01 | Telecalling is a **bottom tab**. The tab bar is **Home · Telecalling** only: Telecalling replaces Files, and Invoices and More are removed for now (owner decision, 2026-11-26, after reviewing the first build). The component gallery is removed. |
| R-02 | The queue panel shows the title "Calling Queue", a count pill (leads after filtering) and the caption "3 Columns: Name, Masked Phone Number, and Calling Action". |
| R-03 | The queue starts with the 8 fictitious seed leads and the 2 seeded call logs from the web. |
| R-04 | **Search** (placeholder "Search name/phone...") filters by name (case-insensitive), masked phone, and raw phone digits. **All / Pending / Done** filters: Pending = not completed (includes in-call), Done = completed. |
| R-05 | The table has columns **Name**, **Phone Number (Masked)**, **Call Action** with the avatar, "Called • MM:SS", shield icon, monospace masked number, green **Call** / red **In Call** exactly as in the web, including row backgrounds, selection outline and avatar colours. |
| R-06 | Empty states use the web's two messages (no contacts / no match). |
| R-07 | Tapping a row selects the lead and shows its history; the selected row has the 2 px light-blue outline. |
| R-08 | **Call** starts a simulated call: lead becomes in-call, the dark dialer appears showing **DIALING…** and `00:00`; after 1.4 s it shows **CONNECTED** and the timer counts up each second. Speaker is on by default. |
| R-09 | The dialer shows initials avatar (green ring; pulse while connected), name, masked phone, status, timer, the 32-bar waveform (amber/short while dialing, green/animated while connected, grey/flat when muted), the five disposition chips (single select), the Speaker / Mute / Record / Keypad toggles, **End Call**, and a blinking red dot while recording. The toggles change appearance only. |
| R-10 | The keypad overlay shows a display ("—" when empty, then the entered characters) and a 3×4 grid `1 2 3 4 5 6 7 8 9 * 0 #`. |
| R-11 | **End Call** (dialer or red **In Call**) completes the lead with duration and disposition (default "Completed"), prepends a log with the date-time in the web format (`04 Jan 2026, 10:30 AM`), closes the dialer, and selects the lead. |
| R-12 | Starting a call on another lead while a call is active **ends the active call first** (logged as in R-11), then starts the new one. Starting a call on the lead already in a call does nothing. |
| R-13 | The history panel shows the web's idle state when nothing is selected, and for a selected lead: avatar, name, masked phone, "N call(s)", the label "CALLING HISTORY & LOGS", and log cards (timestamp, duration, disposition pill, notes if any) or "No calls made to this lead yet." |
| R-14 | **Upload Leads** opens the file picker. Accepted: `.xlsx` and `.csv`. The file must contain a Name column and a Phone column (the web's accepted header names) and at least one row with both values. Success replaces the queue with the new leads, clears logs and selection, and shows the green success banner; the red ✕ appears and restores the seed data. Errors show the web's red banner with the web's wording (PLAN §3). |
| R-15 | **Sample** shares a template file with the web's six sample leads and the headers `Name`, `Phone Number`. |
| R-16 | All numbers shown are masked using the web's `maskPhoneNumber` rules; the raw number is never displayed. |
| R-17 | State is in memory only and resets when the app restarts, as on the web. |
| R-18 | **Full-screen call view (owner request, 2026-11-26, from a design image).** Pressing Call opens a full-screen view: dark navy-to-black gradient; top bar with a back arrow, a pill `CONNECTED · MM:SS` (or `DIALING...`, with a red dot while recording) and a call-history button; a large green-ringed avatar, the lead name and the masked number; a compact waveform; a Quick Call Outcome card with the five chips; Speaker / Mute / Record / Keypad toggles (icon over label, coloured when on); and a wide red End Call button. It uses the same call state and controls as the in-page card. The back arrow and the Android back button minimise it (the call keeps running and the in-page card shows; tapping the card reopens it); the history button shows the lead's logs over the call; the keypad replaces the outcome card; End Call closes it. Nothing else changes. |

## Non-functional requirements

| ID | Requirement | Basis |
|---|---|---|
| N-01 | Visual match to the reference: same colours, radii, spacing and hierarchy; fonts no smaller than 11 dp. | Owner instruction; ui-ux-pro-max |
| N-02 | Touch targets at least 44 dp (visual size unchanged where possible, using hit areas). | Audit A12 |
| N-03 | Accessible: roles, labels and state for buttons, the segmented control, rows and status changes; status is not conveyed by colour alone (text + icon). | ui-ux-pro-max priority 1 |
| N-04 | Animations respect the OS "reduce motion" setting; all loops are stopped on unmount. | ui-ux-pro-max |
| N-05 | No phone number, name, or file content in logs or error reports. | Privacy |
| N-06 | Uploaded file: at most 5 MB; read in memory only; **never modified or deleted** (on Android the picker may return the user's original file); file content is never logged or stored. | Security |
| N-07 | Works with the long queue from an uploaded file (virtualised list). | Performance |
| N-08 | No new backend dependency; no API call. | Analysis §4 |

## Open questions
None blocking. Product questions recorded for later: whether calls should really dial (the audit calls Telecalling "the best fit for a phone"), and whether leads and logs should persist on the server. Both are outside the owner's instruction to match the web screen and are **not** built.
