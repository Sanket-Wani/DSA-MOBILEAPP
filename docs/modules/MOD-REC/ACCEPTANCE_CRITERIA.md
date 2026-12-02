# MOD-REC Call Recording (both sides) — Acceptance Criteria

Draft for Gate A. Type: **A** automated, **M** manual on a real device, **B** build/static check. Every M item is "Not verified" until a device run confirms it. Phases are defined in [PLAN.md](PLAN.md).

| ID | Criterion | Req | Type | Phase |
|---|---|---|---|---|
| AC-01 | With JemRec **as built from the fork** and the MOD-DLR P1 dialer as default phone app, a real outgoing call from DSA on each phone model in the fleet is recorded; playback has both voices; results are tabulated per model (spike report) | R-01 | M | R0 |
| AC-02 | The same spike states for each model: both sides / one side / silent; stereo or mono need; Wi-Fi Calling result; Android version; OEM switches needed during setup | R-11 | M | R0 |
| AC-03 | Owner decisions Q1–Q13 are answered or the defaults confirmed in writing | — | — | Gate A |
| AC-04 | `modules/dsa-recorder` builds (Kotlin + daemon jar) with the stated toolchain; the build fails clearly when JDK 21 / SDK 36 / build-tools are missing; no JemRec package name remains in shipped code (grep check in CI) | N-01, N-04, N-09 | B | R1 |
| AC-05 | Debug builds with all three package ids (`.dev`, `.staging`, production) run the recorder end to end | N-04 | M | R1 |
| AC-06 | The shared protocol fixtures are read by both the Kotlin client tests and the daemon tests; the trimmed command set passes; an unknown command is refused | N-02 | A | R1 |
| AC-07 | Daemon plain-Java tests that cover the kept logic pass (call states, call decisions, restart policy/loop, stall watch, recording loss, closing, handshake, wire, chunk stamps, quality, call form/path, PCM) with answering/messenger/overlay/USB/wireless tests removed rather than skipped | N-08 | A | R1 |
| AC-08 | Setup wizard on a phone: every step states what it switches on before the user acts; pairing code accepted in the notification; setup finishes with the daemon answering an authenticated ping | R-03 | M | R1 |
| AC-09 | Setup refused or incomplete cases show the plain fix: Developer options off, Wireless debugging off, wrong code, OPPO/OnePlus/realme switch, Xiaomi switch, no Wi-Fi | R-03 | A (fake native), M | R1 |
| AC-10 | The status row shows each recorder state and its action; "Stop recorder and turn debugging off" switches USB and Wireless debugging off and the daemon exits | R-04, R-14 | A, M | R1 |
| AC-11 | A Telecalling call is recorded on both sides on at least one phone; the file plays and carries the call's duration within 2 s | R-01, R-02 | M | R1 |
| AC-12 | With the recorder on, every outgoing call (from Telecalling and from elsewhere) and every incoming call answered is recorded; a declined or missed call leaves no file; with "Stop recorder" no call is recorded | R-01, R-04 | M | R1 |
| AC-30 | An **incoming** call is recorded from the answer on both sides; a declined or missed one leaves no file; the mode was set before the answer (while ringing) | R-01, R-05 | M | R1 |
| AC-31 | On each phone model tested, outgoing and incoming calls are recorded with **earpiece, loudspeaker, wired headset and Bluetooth headset**; each result (both / one side / silent) is tabulated; a failing route is documented with the mono-mode result | R-01, R-16 | M | R0, R3 |
| AC-32 | The readiness test at the end of setup passes on a supported phone and fails clearly on an unsupported one; the first call shows a quality mark | R-15 | A (fake), M | R1 |
| AC-13 | With the recorder down, Call still places the call (Q7 default), shows "this call will not be recorded", and the log marks it; no crash | R-05 | A, M | R1 |
| AC-14 | A completed recording is linked to its lead and log entry by lead id and start time; call waiting produces one entry per call; a call joined mid-way is marked; no number appears in file name, metadata, log, report, cache or state (automated scan of state, logs and the error reporter) | R-07, R-10 | A | R1 |
| AC-15 | Collection is atomic: killing the app **during** collection leaves either the daemon copy (collected next time) or a finished file, never both, never a half file; leftover `.part` files are removed at start; no duplicates after repeated kills | R-07, R-08, N-08 | A (fake), M | R1 |
| AC-16 | Recordings left on the daemon after the app was closed/killed/phone restarted are collected on next Telecalling open or before the next call | R-08 | A, M | R1 |
| AC-17 | Empty, silent, one-sided and stopped-early recordings are marked in the history; a normal recording is not marked | R-07 | A, M | R2 |
| AC-18 | Call history lists recordings (date, duration, mark); Share/Open works; Delete asks first and removes the file and its link | R-09 | A, M | R2 |
| AC-19 | The Record control is an indicator driven by real state; no control can turn recording off mid-call; reduced-motion and 44/48 pt targets still hold | R-06 | A | R2 |
| AC-20 | Expo Go, iOS and Android < 12 show "unavailable"/"Not supported" with no crash and no change to other modules | N-03 | A, M | R1 |
| AC-21 | *Keep paired* is offered with an informed yes; with it off, the app shows a re-pair prompt after the pairing is refused | R-12 | A, M | R1 |
| AC-22 | MOD-SW: switching Telecalling off or releasing the default phone app is blocked or stops recording with a clear message; no orphan daemon state | R-14 | A, M | R2 |
| AC-23 | Storage full mid-call yields a file marked "stopped early", not a crash or a silent loss; a low-space warning is shown before a call | N-08 | A, M | R2 |
| AC-24 | Reboot, Wi-Fi loss, app killed mid-call, pairing expired, role lost: each behaves as the PLAN state table says (recorder returns or the user is told what to do) | N-08 | M | R3 |
| AC-25 | Boot/keep-alive/network revive (WorkManager) bring the recorder back without opening the app on the fleet's phones, or the failure is documented per vendor | N-08 | M | R3 |
| AC-26 | Verified on at least one phone of each vendor in the fleet, one single-SIM, one dual-SIM, VoLTE, and Wi-Fi Calling if used | N-11 | M | R3 |
| AC-27 | Security review done: threat model documented, ADB key protection decision recorded, no exported component callable by other apps (manifest check), token never logged (log scan), daemon files 0600 | N-07 | A, B, review | R1, R3 |
| AC-28 | `NOTICE.md`, `PROVENANCE.md` and per-library licences present; `npm audit --audit-level=high` and the native dependency list reviewed | N-05 | B | R1 |
| AC-29 | `npm run check` passes with no skipped or deleted tests; all earlier modules' tests unchanged | N-10 | A | all |
