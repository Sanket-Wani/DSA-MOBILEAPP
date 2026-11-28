# MOD-TC Telecalling — Verification Report

> Manual verification needs a real device. This machine has no Android SDK, emulator or Xcode, so **nothing visual has been verified by Claude**. The owner's Expo Go on an Android phone is the verification device (it worked for the foundation). Everything below marked **Not verified** is a request for the owner to check.

## How to run it
```powershell
npm run start:go
```
Scan the `exp://` QR code with Expo Go, then tap the **Telecalling** tab. (Plain `npm start` prints a development-build QR code that Expo Go cannot open.)

## Checklist for the owner (compare with the three reference screenshots)

| # | Check | AC | Status |
|---|---|---|---|
| 1 | The bottom bar shows only **Home** and **Telecalling** (phone-call icon); the Telecalling tab opens the screen under a "Telecalling" header (no back arrow, it is a tab); the content is not hidden behind the tab bar | AC-01 | Not verified |
| 2 | Queue panel matches reference 1: "Calling Queue" + count pill 8, the caption, **Upload Leads** / **Sample** buttons, search box, **All / Pending / Done**, the table with the avatar circles, "Called • 02:22" and "Called • 01:25", shield icons, monospace masked numbers, green Call buttons, light-grey zebra rows | AC-02, AC-04, AC-16 | Not verified |
| 3 | **All three columns are visible with nothing cut off** at your phone's width (names may wrap to two lines) | AC-16 | Not verified (depends on the phone's width) |
| 4 | Search and the three tabs behave; the count pill follows them; "No contacts match your search" appears | AC-03 | Not verified |
| 5 | Tap **Call** on Rahul Sharma: the page scrolls to the dark dialer; it shows DIALING… then CONNECTED about 1.4 s later and the timer runs; the row turns light green with a red **In Call** button | AC-05 | Not verified |
| 6 | Dialer matches reference 2/3: avatar with green ring and pulse, name, shield + masked number, 32-bar waveform animating (amber/short while dialing, green while connected, flat grey when Mute is on), five outcome chips, Speaker (on) / Mute / Record / Keypad toggles, red **End Call** | AC-06 | Not verified |
| 7 | Keypad overlay opens above the controls, shows "—", and appends digits; it is not clipped | AC-07 | Not verified |
| 8 | **End Call** (dialer) and the red **In Call** (row) both finish the call; the row shows "Called • MM:SS"; History shows "1 call" with the date-time, duration and chosen outcome | AC-08, AC-10 | Not verified |
| 9 | Calling a second lead mid-call ends the first and starts the second | AC-09 | Not verified |
| 10 | Tapping a row selects it (light-blue outline) and scrolls to its history | AC-10 | Not verified |
| 11 | **Upload Leads** with a small CSV (columns `Name`, `Phone Number`): green banner "Successfully loaded N contacts from "file.csv"!", queue replaced, red ✕ restores the seed | AC-11 | Not verified |
| 12 | **Upload Leads** with an Excel `.xlsx` (same columns): same result. If it shows "Failed to parse file", tell Claude (Hermes check, see below) | AC-11 | Not verified |
| 13 | Upload a wrong file (a `.txt`, an `.xls`, a CSV without a phone column): the red banner shows the matching message and the queue is unchanged | AC-12 | Not verified |
| 14 | **Sample** opens the share sheet with `telecalling_sample_template.csv`; sharing it to Files/Drive and uploading it back works | AC-13 | Not verified |
| 15 | Close and reopen the app: everything is back to the 8 seed leads | AC-15 | Not verified |
| 16 | With the phone's "remove animations" setting on, the waveform and pulse stay still | AC-18 | Not verified |
| 17 | Buttons, chips and toggles are comfortable to tap; no text looks too small | AC-17 | Not verified |
| 18 | Tap **Call**: the full-screen view matches the design image (gradient, status pill with timer, large avatar and name, waveform, Quick Call Outcome, four toggles with labels, wide red End Call); the status bar icons are readable on the dark background; back arrow minimises (the card shows in the page; tapping it reopens); the clock icon opens the lead's history; Keypad swaps the outcome card for a keypad | AC-21 | Not verified |

## What *is* verified (automatically, see TEST_REPORT.md)
All logic, state transitions, validation messages, masking, filtering, windowing, real `.xlsx` reading in Node, accessibility roles/labels/states, animation switching and cleanup, and that the module has no network code.

## Known limits and findings to review

| Item | Detail |
|---|---|
| `.xlsx` on Hermes | The reader (`read-excel-file`, pure JS, 0 advisories) is verified in Node and bundles for Android/iOS, but **has not run on Hermes**. A static check found no DOM/Worker dependency except one: for a sheet larger than about 0.5 MB compressed (tens of thousands of rows) its zip library tries a Web Worker, which React Native lacks; such a file shows the "Failed to parse file" message. Use CSV for very large lists |
| `.xls` | Not supported (the web's library has two unfixed high-severity advisories); the message asks for `.xlsx` or `.csv` |
| Contrast | The web's hint colour `#94a3b8` on white (empty-state sentence, "No calls made…") is about 2.6:1, below the 4.5:1 guideline. It is kept because the owner asked for the reference unchanged. A change to `#64748b` (4.8:1) would fix it; not applied |
| Calls are simulated | As on the web: no real call, microphone, recording or audio. No beeps |
| Data is not saved | In memory only, as on the web; closing the app resets it |
| iOS | Not tested (no Mac/iPhone here); no iOS-specific code was written |
