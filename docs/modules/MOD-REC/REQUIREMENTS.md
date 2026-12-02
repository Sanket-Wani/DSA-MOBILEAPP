# MOD-REC Call Recording (both sides) — Requirements

Draft for Gate A (2026-11-30). Traces to the owner's request and [ANALYSIS.md](ANALYSIS.md). Defaults in the analysis §7 apply unless the owner changes them. "Android" means Android 12 (API 31) or newer unless stated; below that the feature is reported unavailable.

## Functional

| ID | Requirement |
|---|---|
| R-01 | **Every outgoing and every incoming phone call** on Android 12+ is recorded **on both sides** (the user and the other party) while the recorder is switched on, **whatever the audio route** (earpiece, loudspeaker, wired headset, Bluetooth headset) — owner decision 2026-11-30. This includes personal calls on the phone and calls not made through DSA, because the recorder watches the phone, not the dialer. Nothing from other apps is recorded: not messengers, Meet or VoIP. |
| R-02 | Recording happens in the phone's call audio path through the shell-privileged recorder ported from JemRec; **DSA itself never opens an audio device and does not request `RECORD_AUDIO`**. |
| R-03 | **One-time setup** is guided inside DSA (More or Telecalling, "Recording setup"): notifications, Developer options, USB and Wireless debugging, per-vendor switches (OPPO/OnePlus/realme, Xiaomi), pairing with the 6-digit code typed into a notification, automatic finish. Each step states what it will switch on, in plain words, **before** the user does it. |
| R-04 | A **status row** shows the recorder state (Not set up / Setting up / Ready / Not running / Needs pairing / Not supported) with the action that fixes it, and a "Stop recorder and turn debugging off" action. |
| R-05 | Before a Telecalling call the app makes sure the recorder runs (one revive attempt). If it cannot be reached, the call is **not blocked** (owner answer, Q7), the user is told "this call will not be recorded", and the log says so. Recording itself needs no per-call switching: the recorder stays in automatic mode while switched on. |
| R-15 | **Unknown fleet.** Setup ends with a readiness test; a phone that fails it (or a call whose recording is silent or one-sided) is reported as "Recording not supported/incomplete on this phone", never shown as recorded. |
| R-16 | Every acceptance run on a phone model covers **each audio route** (earpiece, loudspeaker, wired headset, Bluetooth headset), incoming and outgoing. |
| R-06 | The existing **Record** control on the call views becomes a **status indicator** (REC / not recording / unavailable) driven by the real recorder state; it is not a switch the user can turn off mid-call. |
| R-07 | When the call ends the app collects the finished recording from the recorder, converts it to an `.ogg` (Opus) file in app-private storage, links it to the lead and call log entry, and only then deletes the recorder's copy. A recording that is empty, silent, one-sided, or stopped early is **marked as such**, not silently kept as good. |
| R-08 | Recordings collected after the app was closed, killed or the phone restarted are collected the next time Telecalling opens or before the next call, never lost and never duplicated. |
| R-09 | The lead's call history lists each recording (date, duration, quality mark) and offers **Share/Open** (Q6) and **Delete** (with confirmation). |
| R-10 | The phone number is never read from the call log, never stored with the recording, never logged, never in the file name. The link between a recording and a lead is the lead id and the call's start time. No `READ_CALL_LOG` / `READ_CONTACTS`. |
| R-11 | **Quality**: default Opus bitrate 32 kbit/s, stereo (one side per channel where the phone allows). Mono mode and the Wi-Fi Calling (mixer) path are included only if the device test says the fleet needs them (Q9). |
| R-12 | A pairing that Android would drop after 7 days is kept (*Keep paired*), with the user's informed yes, and the app shows when re-pairing is needed. |
| R-13 | A visible recording indicator to the telecaller is shown for the whole call. Any notice to the other party is outside the app (Q2). |
| R-14 | Telecalling switched off (MOD-SW) or the default-phone role released also stops recording; the owner's guard in MOD-SW is extended, not duplicated. |

## Non-functional

| ID | Requirement |
|---|---|
| N-01 | New native code in one local Expo module `modules/dsa-recorder` (Kotlin + Java daemon source), behind one TypeScript wrapper `src/features/telecalling/recording/`. Screens never call native APIs. `modules/dsa-dialer` gains no recorder code. |
| N-02 | **DRY.** One constants definition per side for every identifier; package name always from `context.packageName`; one protocol definition (shared fixtures) tested on both sides; reuse `DsaInCallService` events, `Banner`, `ConfirmSheet`, `shareFile`, `localPrefs`, the module registry (MOD-SW); no second state library; no copy of JemRec's UI, themes, answering machine, messenger/VoIP, call-log lookup, trash, retention UI. |
| N-03 | Runs in a **development build**; Expo Go and iOS report "unavailable" without crashing; Android < 12 reports "Not supported". Nothing in the rest of the app changes on those platforms. |
| N-04 | No literal `com.jemcik.jemrec` or `JemRec` remains in shipped code except in `NOTICE`/provenance text and an upstream-commit note. DSA's three package ids (`.dev`, `.staging`, production) all work. |
| N-05 | **Provenance**: Apache-2.0 retained; `NOTICE.md` entries for JemRec, scrcpy (with the list of patches), libadb-android (taken under Apache-2.0), BouncyCastle, Conscrypt; `PROVENANCE.md` records the upstream commit (`46acb30`) and every deviation. |
| N-06 | **Permissions** added are only those the ported path needs: `INTERNET` (loopback socket), `WRITE_SECURE_SETTINGS` (self-granted over ADB, not requestable), `FOREGROUND_SERVICE`+`SPECIAL_USE` if a collection service is required, `POST_NOTIFICATIONS` (already requested), `WAKE_LOCK`/boot only in R3. The three permissions `libadb-android` implies (`WRITE_EXTERNAL_STORAGE`, `READ_EXTERNAL_STORAGE`, and `READ_PHONE_STATE` which DSA keeps for its own use) are reviewed one by one. Each added permission has its reason written beside it. |
| N-07 | **Security**: socket bound to `127.0.0.1` with the mutual HMAC handshake kept as is; token never logged; ADB key storage reviewed (keystore wrapping evaluated in R1); no exported component callable by other apps; recordings in app-private storage; daemon files `0600` and deleted after collection; `Custodian` clean-up on uninstall. |
| N-08 | **Failure behaviour** is stated for each case in the PLAN state table and tested: recorder down, Wi-Fi lost, reboot, app killed mid-call and mid-save, pairing expired, storage full, silent audio, one side only, call waiting, Telecalling off, role lost. |
| N-09 | **Build**: the daemon jar is produced from source by a build step (JDK 21, `android-36`, build-tools 36.0.0, `javac --release 17`, `d8 --min-api 31`) and bundled as an asset; the step fails with a clear message when the toolchain is missing (Q10). |
| N-10 | Thin client rules and MOD-DLR rules still hold (no PII logging, staging/demo data only, no production API targets). |
| N-11 | **Verification honesty**: all Kotlin/Java/device behaviour is **Not verified** until built and run on real phones. Real-device verification on at least one phone of each vendor in the fleet (Q4), single and dual SIM, VoLTE, is required before the unit can be Completed. |

## Out of scope
Messenger/VoIP/Google Meet/Zoom recording, answering machine and greetings, ask-first prompts and the over-call button, Quick Settings tile, JemRec's themes/UI/waveform player/trash/retention UI/m4a share, "when JemRec is off" debugging feature, self-test screen beyond a minimal readiness check, recording personal calls, upload to DSA-Web (separate backend unit, Q11), transcription, iOS (impossible: the platform gives apps no call audio), Play Store distribution (internal APK only), push notifications.
