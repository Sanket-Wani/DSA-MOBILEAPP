# MOD-DLR Real Calling (Default Dialer) — Acceptance Criteria

Draft for Gate A. Type: **A** automated, **M** manual on a real device. Every M item is "Not verified" until the owner or a device run confirms it.

| ID | Criterion | Req | Type | Phase |
|---|---|---|---|---|
| AC-01 | Call on a lead while DSA is not default shows Android's "Make DSA your default phone app?" prompt | R-01 | M | P1 |
| AC-02 | Declining the prompt places no call and shows the plain message; the app keeps working | R-01 | A, M | P1 |
| AC-03 | Once default, Call on a dual-SIM phone shows a SIM popup with each SIM's label and slot; a single-SIM phone skips it | R-02 | A, M | P1 |
| AC-04 | The chosen SIM places a real call to a test number; the phone's own call log shows it on that SIM | R-03 | M | P1 |
| AC-05 | In-call screen shows Dialing → Connected from real call events, timer starts at the real connect time, ends when the other side hangs up | R-04 | A (fake native), M | P1 |
| AC-06 | End Call hangs up the real call | R-05 | M | P1 |
| AC-07 | Mute, Speaker, Keypad tones, Hold and audio route (earpiece/speaker/Bluetooth) act on the real call | R-05 | M | P2 |
| AC-08 | An incoming call shows the full-screen answer/decline screen (locked and unlocked phone); answer, decline and missed behave correctly | R-06 | M | P2 |
| AC-09 | After a call the outcome chips and notes save a log with start, connect, duration, outcome, SIM label, direction | R-07 | A, M | P1 |
| AC-10 | No screen, in-call screen or notification shows a phone number; the raw number is absent from reducer state, logs and error reports | R-08, R-09, N-06 | A | P1 |
| AC-11 | The status row shows default-dialer state and opens Android's default-app settings | R-11 | A, M | P1 |
| AC-12 | iOS: Call opens the system dialer via `tel:`; Expo Go shows "unavailable" without crashing | R-12, N-02 | A, M | P1 |
| AC-13 | Uninstalling DSA while default returns the phone to the stock dialer; emergency calls unaffected | N-04 | M | P4 |
| AC-14 | Leads and call logs load from and save to the backend per user; another user cannot see them | R-10 | A (MSW), M (staging) | P3 |
| AC-15 | Offline calls queue their logs and sync when online | R-10 | A, M | P3 |
| AC-16 | Verified on one Samsung and one non-Samsung phone, one single-SIM and one dual-SIM | N-09 | M | P4 |
| AC-17 | `npm run check` passes with no skipped tests; foundation and other modules' tests unchanged | — | A | all |
