# MOD-TC Telecalling — Acceptance Criteria

A = automated test, M = manual verification on a device (owner). Each criterion traces to REQUIREMENTS.

| ID | Criterion | Req | How |
|---|---|---|---|
| AC-01 | The tab bar shows exactly Home and Telecalling; Telecalling opens the screen; `/files`, `/invoices`, `/more` and `/gallery` no longer exist. | R-01 | A, M |
| AC-02 | The queue panel shows "Calling Queue", the count pill, the caption "3 Columns: Name, Masked Phone Number, and Calling Action", and the 8 seed leads with 2 already "Called • 02:22" / "Called • 01:25". | R-02, R-03 | A, M |
| AC-03 | Search by name, masked phone and raw digits narrows the list and the count pill; All / Pending / Done filter correctly (Pending includes in-call); empty results show the web's two empty states. | R-04, R-06 | A, M |
| AC-04 | Each row shows avatar (grey / indigo / green), name, shield + monospace masked number, green **Call** or red **In Call**; the selected row has the light-blue outline; the in-call row is light green. | R-05, R-07 | A, M |
| AC-05 | Pressing **Call** shows the dark dialer with **DIALING…** and `00:00`; after 1.4 s it shows **CONNECTED**; the timer advances once per second only while connected. | R-08 | A, M |
| AC-06 | The dialer shows the waveform (amber short / green animated / grey flat when muted), five disposition chips (one selectable), Speaker (on by default), Mute, Record (blinking red dot), Keypad, and **End Call**; toggles change appearance only. | R-09 | A, M |
| AC-07 | The keypad shows "—" when empty and appends pressed keys; layout `1–9 * 0 #`. | R-10 | A, M |
| AC-08 | **End Call** (either control) completes the lead (duration, disposition or "Completed"), adds a log with the `DD Mon YYYY, hh:mm AM/PM` timestamp, closes the dialer and selects the lead; the row shows "Called • MM:SS". | R-11 | A, M |
| AC-09 | Calling another lead during a call ends the first (logged) and starts the second; tapping Call on the lead already in a call does nothing. | R-12 | A |
| AC-10 | The history panel shows the idle message, and for a selected lead its avatar, name, masked number, "N call(s)", the label and log cards or "No calls made to this lead yet." | R-13 | A, M |
| AC-11 | Uploading a valid `.csv` and a valid `.xlsx` replaces the queue, clears logs and selection, shows the green banner with the exact text and the red ✕; ✕ restores the seed. | R-14 | A (both formats), M |
| AC-12 | Each upload error in PLAN §3 appears in the red banner with its exact text; `.xls`, wrong columns, empty, oversize and unreadable files never change the queue. | R-14, N-06 | A |
| AC-13 | **Sample** shares a CSV with the headers `Name`, `Phone Number` and the six sample leads, and that file uploads back successfully. | R-15 | A (content, round trip), M (share sheet) |
| AC-14 | Only masked numbers are rendered anywhere; the raw number appears in no rendered text, log call or error report. | R-16, N-05 | A |
| AC-15 | State resets to the seed after the app restarts. | R-17 | M |
| AC-16 | Visual match to the three reference screenshots (colours, radii, hierarchy), all three columns visible on a 360 dp phone, no text below 11 dp. | N-01 | M |
| AC-17 | Buttons, chips, toggles and rows have 44 dp touch areas and screen-reader roles/labels/state; call status is announced; status is never colour-only. | N-02, N-03 | A (roles/labels), M |
| AC-18 | With OS reduce-motion on, no looping animation runs; all timers and animations stop when leaving the screen. | N-04 | A (hook cleanup), M |
| AC-19 | The module makes no network request. | N-08 | A |
| AC-21 | Pressing Call opens the full-screen view (status pill, avatar, name, masked number, waveform, outcome card, four toggles, End Call); back arrow and Android back minimise it with the call still running and the in-page card shown; tapping the card reopens it; the history button shows the lead's logs and closes; the keypad replaces the outcome card; End Call closes it; a new call re-opens it even after an earlier one was minimised; no raw phone number. | R-18 | A (13 tests), M |
| AC-20 | Regression: foundation checks stay green (typecheck, lint, format, all earlier tests); navigation tests still pass; `npm audit --audit-level=high` reports 0 high/critical; the Android and iOS bundles build. | — | A |
