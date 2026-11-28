# MOD-TC Telecalling — Plan

## 1. API mapping
**None.** The web screen calls no API and there is no Telecalling endpoint (ANALYSIS §4). The module is self-contained, makes no network request, and does not depend on BT-2, S1, S2 or BT-3. No DSA-Web change.

## 2. Decisions and adaptations (industry-standard choices, recorded instead of asking)

| # | Decision | Reason |
|---|---|---|
| D1 | **Simulated calls only**, exactly like the web. No `tel:` dialling, no call recording, no microphone. | Owner: "keep exactly the same, do not add additional stuff". Real dialling is a possible later product decision. |
| D2 | **In-memory state**; resets on app restart; an upload replaces the queue. | Web parity (R-17). |
| D3 | **`.xlsx` via `read-excel-file`** (pure JS, 0 advisories, no native module) and **CSV via a small in-house parser**. **`.xls` (legacy) is not supported** and gets a clear message. | The web's `xlsx@0.18.5` has 2 high-severity advisories with no npm fix (verified) and would fail the CI audit gate. `.xls` can only be read by that library. |
| D4 | **Sample** shares `telecalling_sample_template.csv` (same 6 rows and headers) through the system share sheet. | The web writes an `.xlsx` with the same library; a CSV needs no writer dependency and uploads back through the same path. |
| D5 | File picking and sharing use **`expo-file-system` (`File.pickFileAsync`, `File`) and `expo-sharing`**. A separate document-picker package was installed, found redundant and removed. | Fewest dependencies; all are Expo Go compatible. |
| D6 | **Bottom tab.** First build put it under More (the approved tab set was fixed by A4). After review the owner changed this: tabs are now **Home · Telecalling**; Files, Invoices, More and the component gallery are removed. | Owner decision 2026-11-26 (supersedes A4's tab set for now). |
| D7 | **Single column on the phone** in the web's stacked order: Queue, then the dialer (only during a call), then History. The screen **scrolls to the dialer when a call starts** and **to the history when a row is tapped**. | The web's two columns cannot fit a phone; without the scroll the dialer would start off-screen below the table. No new UI. |
| D8 | **A call started while another is active ends the active call first** and logs it. | Fixes the web quirk (lead stuck "in-call", no log) in the way its own code comment states. |
| D9 | **No audio beeps.** | The web uses the browser's Web Audio; there is no equivalent in Expo Go without adding an audio library and assets. |
| D10 | **Colours, radii and type are the web's** (the reference screenshots' inline values, kept in one module palette, plus design tokens where the web used them). Fonts are never below 11 dp. | Owner instruction; the web's Telecalling uses slate/green/red values that are not design tokens (audit 05 §5.4). |
| D11 | **Phone compaction only where a 360 dp width forces it**: page and panel padding 12 dp, table cell padding 6 dp, fixed 88/80 dp phone and action columns, the name column wraps. Disposition chips and dialer toggles get hit areas to reach 44 dp without changing the look. | Audit A12 / ui-ux-pro-max touch rules; keeps all three columns visible. |
| D12 | **Motion**: pulse ring, waveform and record blink use native-driver animations and are replaced by static equivalents when the OS "reduce motion" setting is on. | ui-ux-pro-max / accessibility. |
| D13 | **Reporting** gains phone-like keys (`phone`, `mobile`, `msisdn`) in the scrubber. | Privacy N-05. Touches `src/lib/reporting.ts` only. |
| D15 | **Full-screen call view** (R-18) built with a React Native `Modal` and a native `linear-gradient` background (no new package). It replaces the in-page card while open, so controls are never duplicated; minimise state is kept per call in the screen (a call counter), not in the reducer, so the tested state machine is unchanged. Back arrow = minimise (not end) because ending a call by a back gesture would be destructive. | Owner design image; ui-ux-pro-max: predictable back. |
| D14 | **Skills**: ui-ux-pro-max (touch targets, accessibility, motion, no emoji icons, 4 dp rhythm) and unslop were used as **review checklists**. Unslop's redesign passes (new palette, type, hero) were **not** applied because the owner requires the web reference unchanged. | Owner instruction takes precedence. |

## 3. Upload behaviour (error wording from the web)

| Condition | Message |
|---|---|
| Extension not `.xlsx` / `.csv` | `Invalid file type. Please upload only Excel (.xlsx) or CSV (.csv) files.` (web text minus `.xls`) |
| Extension `.xls` | `Legacy .xls files are not supported. Please save the file as Excel (.xlsx) or CSV (.csv) and upload again.` |
| Larger than 5 MB | `The file is too large. Please upload a file up to 5 MB.` |
| Workbook with no sheets | `The uploaded workbook contains no sheets.` |
| Fewer than 2 rows | `The file does not have enough data. Please include a header row and at least one contact row.` |
| Missing Name or Phone column | `Invalid file structure! The file must contain both 'Name' and 'Phone Number' columns. Found columns: [<headers>]. Please check your headers and upload again.` |
| No row has both values | `No valid rows found. Please make sure the rows contain both Name and Phone Number.` |
| Unreadable file | `Failed to parse file. The file may be damaged or in an unsupported format.` (no parser internals or content) |
| Success | `Successfully loaded N contacts from "<file name>"!` |

Header matching (web): lower-cased with non-alphanumerics removed. Name: `name, fullname, clientname, customername, contactname, leadname, borrowername, applicantname, person`. Phone: `phone, phonenumber, phoneno, mobile, mobilenumber, mobileno, contact, contactnumber, contactno, cell, tel, telephone`.

## 4. Design (files)

```
src/features/telecalling/
  types.ts            LeadContact, CallLog, ActiveCallState
  phone.ts            maskPhoneNumber (web logic, ported exactly)
  time.ts             formatDuration (MM:SS)
  seed.ts             8 seed leads + 2 seed logs
  callState.ts        pure reducer: start / connect / tick / toggles / disposition / keypad / end / select / load / reset
  filter.ts           filterContacts (search + tab), leadInitials
  leadsFile.ts        CSV parser, rows -> leads, readLeadsFile (xlsx/csv), sample CSV
  useTelecalling.ts   reducer + timers + upload/sample/search/tab handlers
  palette.ts          the web's colours for this screen
  components/         LeadAvatar, CallingQueue (header, search, tabs, banners), QueueRow,
                      ActiveDialer, Keypad, Waveform, PulseRing, HistoryPanel
  TelecallingScreen.tsx
src/app/(tabs)/telecalling.tsx   thin route (a tab)
src/lib/format.ts         + formatDateTime ("04 Jan 2026, 10:30 AM")  (shared, web format)
```

Dependencies added: `expo-file-system`, `expo-sharing`, `read-excel-file`. No backend, no state-library change (screen-local reducer; the web also used local state).

## 5. Test plan
Automated (Jest + RNTL): `maskPhoneNumber` table; `formatDuration`/`formatDateTime`; reducer (start, connect only after 1.4 s, timer only when connected, toggles, one disposition, keypad, end, default "Completed", second call ends first, same-lead call ignored, select, upload replaces/clears, reset); filter + search incl. raw phone; CSV parser (quotes, commas, CRLF, BOM); header detection and every upload error/success; a real `.xlsx` fixture; hook timers with fake timers (dialing → connected at 1.4 s, ticks, cleanup); component tests (rows, buttons, states, empty states, banners, chips, keypad, history); navigation (More → Telecalling); scrubber covers phone keys; no network call is made.
Manual (owner, device): visual comparison with the three references, scrolling, the call flow, upload of a real CSV and `.xlsx`, Sample share, reduce-motion, small phone.

## 6. Risks
`read-excel-file` on Hermes is verified only by bundling and Node tests; if it fails on the device the user sees the "Failed to parse" message and CSV still works. The 3-column fit on very narrow phones is verified by the owner on a device.
