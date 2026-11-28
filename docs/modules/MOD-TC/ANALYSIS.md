# MOD-TC Telecalling — Analysis

> Status: analysis complete 2026-11-26 (owner instruction to start; owner workflow: analyse → requirements, plan, API mapping, acceptance criteria → implement → test/verify/fix → documentation and owner approval). Everything below marked **[V]** was read directly in the DSA-Web source (read-only) or in the owner's three reference screenshots; **[I]** is inference.

## 1. What exists today

| Item | Finding |
|---|---|
| Web source | `DSA-Web/src/modules/Telecalling.tsx`, 1,247 lines **[V]**, reached from the sidebar item "Telecalling" (`Sidebar.tsx`, `App.tsx`) |
| Backend / API | **None.** The file imports no API client and makes no network call **[V]**. No Telecalling table or endpoint exists (audit 05, 06 #30, 12 C11; BC-20 "only if product confirms") |
| Persistence | **None.** All state is React `useState`; a reload restores the built-in dummy data **[V]** |
| Data | 8 fictitious seed leads (Rahul Sharma … Pooja Mehta), 2 of them already "completed" with a seeded log **[V]** |
| Telephony | **Simulated.** "Call" opens an on-screen dialer; after 1.4 s the status flips from *Dialing…* to *Connected* and a timer runs. No call is placed; `rawPhone` is never dialled **[V]** |
| Audio | Short Web Audio beeps on call start/end and on keypad presses **[V]** |
| Reference screenshots | (1) idle: queue + empty "Calling History & Logs"; (2) call in progress: dark dialer card + selected lead history; (3) narrow/stacked layout of the dialer and history |

## 2. Behaviour to reproduce (from the source)

**Calling Queue panel** (white panel, radius 10, border, padding 20/24)
- Title "Calling Queue" + count pill (number of leads **after** search/tab filtering); caption "3 Columns: Name, Masked Phone Number, and Calling Action".
- Buttons "Upload Leads" (cloud-upload icon) and "Sample" (download icon). After an upload a red ✕ resets to the seed data.
- Search box (placeholder "Search name/phone...") and segmented control **All / Pending / Done**.
- Banners: red error (alert icon) and green success (check icon) for uploads.
- Table with three columns: **Name** (45%), **Phone Number (Masked)** (35%), **Call Action** (20%, centred). Rows alternate white/`#fafafa`; the row of the lead in a call is `#f0fdf4`; the selected row has a 2 px `#bfdbfe` inset outline. Tapping a row selects the lead.
  - Name cell: 32 px initials avatar (grey; indigo when completed; green when in call) + name + (if completed) green "✓ Called • MM:SS".
  - Phone cell: green shield-check icon + monospace masked number.
  - Action cell: green **Call** (phone icon) or, for the lead in the active call, red **In Call** (phone-off icon) which ends the call.
- Empty states: "No contacts uploaded yet / Upload an Excel or CSV file in the section above to automatically populate contacts." and "No contacts match your search / Try adjusting your search query or switching tabs."

**Active dialer** (appears only during a call; dark navy `#0f172a`, radius 14)
- Row 1: 44 px avatar with green border (pulse ring when connected), name, shield + masked phone, status dot + **DIALING…** (amber) or **CONNECTED** (green), timer `MM:SS` (monospace), a blinking red dot while recording.
- Row 2: waveform of 32 bars (amber/short while dialing, green/animated when connected, grey/flat when muted).
- Row 3: disposition chips **Interested, Follow Up, RNR, Busy, Not Interested** (single select, sky-blue when selected).
- Row 4: four 38 px toggles **Speaker (default on), Mute, Record, Keypad** and a red pill **End Call**. The toggles change appearance only.
- Keypad overlay: a 3×4 grid (`1–9 * 0 #`) with a display line (shows "—" when empty). No call effect.

**Calling History & Logs panel**
- Idle: round history icon, "Calling History & Logs", "Click on any lead in the queue to view its call history. Press the green **Call** button to start a call."
- Lead selected: avatar, name, masked phone, "N call(s)" pill, uppercase label "CALLING HISTORY & LOGS", then log cards (timestamp, clock + duration, blue disposition pill, optional notes) or "No calls made to this lead yet."

**State machine**
- Start call: lead → in-call, dialer opens (Speaker on).
- End call (dialer **End Call** or the red **In Call** button): lead → completed with duration and disposition (default "Completed"); a log with `formatDateTime(now)` ("04 Jan 2026, 10:30 AM") is prepended; the dialer closes and the lead is selected.
- Upload: replaces the queue and clears all logs and the selection. Header matching is on normalised names (`name, fullname, clientname, …` / `phone, mobile, contact, …`); a file needs both columns, and rows need both values. Error messages are fixed strings (see Requirements).
- Phone masking: `maskPhoneNumber` (10-digit → `98******45`; `+91` forms → `+91 98******45`).

## 3. Quirks in the web version (decisions needed, see PLAN §2)
1. **Starting a second call while one is active** leaves the first lead stuck as "in-call" with no log (the code comment says it should "prompt or automatically end previous").
2. **Notes** exist in the data model and in the seed logs but **no input field exists** to enter them.
3. The beeps use the browser's Web Audio API.
4. Search matches the **raw** phone number as well as the masked one, so a user can find a lead by typing digits that the UI hides.
5. `xlsx` (SheetJS 0.18.5, the version on npm) has two **high-severity** advisories (prototype pollution, ReDoS) with **no fix on npm** (verified with `npm audit` on a scratch project; also R-22).

## 4. Dependencies and API mapping

| Need | Existing endpoint | Verdict |
|---|---|---|
| Leads, call logs, dispositions | none | **No API mapping exists or is required.** Data is session memory, exactly like the web. No DSA-Web change, no BC-20, no BT unit |
| Authentication / roles | none used | The module makes no API call, so it does **not** depend on BT-2, S1 or S2 (consistent with the owner's instruction that Telecalling analysis and planning must not wait for authentication) |
| Foundation | yes | Uses tokens/theme, navigation, `Screen`/`Card`/`Text`/`Button`, `reporting` |
| New native/JS capabilities | — | File picking, reading, sharing (Expo modules in Expo Go); `.xlsx` reading (see PLAN) |

Future persistence (storing leads and call logs on the server) would be a new backend unit and a product decision. It is **out of scope** and not assumed.

## 5. Privacy and security
- Phone numbers and names are personal data. The UI shows masked numbers only; the raw number lives in memory only, is never logged, persisted, put in the query cache, or sent anywhere.
- An uploaded file is read in memory only and is never modified or deleted (on Android the picker may hand back the user's original file, so deleting it would be destructive).
- Reporting must scrub phone-like fields (the foundation scrubber currently covers tokens/passwords only).
- Only fictitious data in tests and fixtures.

## 6. Risks
| Risk | Mitigation |
|---|---|
| `.xlsx` parsing library unproven on React Native | Choose a pure-JS library with no advisories, test with a real `.xlsx`, verify Android bundling; fall back to CSV with a clear message |
| 3-column table is tight on a 360 dp phone | Name column flexes and wraps; compact cell padding; verified on device |
| Large uploads freeze the UI | Size cap and a list that virtualises |
| The dialer is below the queue on a phone | Scroll to it when a call starts (see PLAN) |
| Timers leaking after unmount | Hook cleans up; unit-tested with fake timers |
