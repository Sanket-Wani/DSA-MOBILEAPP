# MOD-REC R1 — Detailed work plan (draft for the owner's go-ahead)

Prepared 2026-11-30. It refines [PLAN.md §5 R1](PLAN.md); where they differ, **this file wins for R1** and PLAN.md is amended to match. **No code is written until the owner approves this plan.** Estimates are mine and unmeasured; work stops and is re-planned at twice the figure.

## 1. What changed since the plan was written
| Change | Effect on R1 |
|---|---|
| R0 skipped by the owner (2026-11-30): no separate JemRec test | The first evidence that a phone records both sides will come from R1 itself. PLAN D14 is superseded. R1 therefore gets **early device milestones** (§3) so a phone problem shows up before most of the code exists |
| D6: every outgoing and incoming call is recorded, daemon stays in AUTOMATIC | Piece 1b must **not** add "mode returns to OFF after a recording". No per-call mode switching, no number read. Calls not started from Telecalling become **unlinked** entries (needs a list in R1, not only R2) |
| Unknown fleet | R1 includes a **readiness test** at the end of setup and the "not supported on this phone" state (AC-32, R-15) |
| DSA development build now works in the cloud (EAS, build 51793382…, Kotlin compiled) | Compile errors in new Kotlin can be found without a local toolchain; the **daemon jar and the JVM tests cannot** (below) |

## 2. Prerequisite and the one real build risk
JemRec builds its on-phone daemon with `shellserver/build.sh`, which insists on **JDK 21 exactly**, `android-36`'s `android.jar` and `build-tools;36.0.0` (d8) (JemRec docs/DEVELOPMENT.md). Gradle runs it as part of the build and packages the jar as an asset. Consequences for DSA:
- **EAS cloud build:** unproven whether its image provides JDK 21 and those SDK parts. A first task (piece 1b-0, ≈ half a day) is a **spike**: run the jar build inside an EAS build. If it works, nothing local is needed for the app.
- **Local machine:** no JDK or SDK today; the pure-Kotlin and daemon JUnit tests (AC-06, 07) need JDK 21 + SDK 36 locally, or a CI job.
- **Fallback if the EAS spike fails:** build the jar in a CI job or on one machine and **commit it with a recorded SHA-256 and the build recipe**. This reverses the owner's Q10 default ("no committed binary"), so it needs the owner's explicit decision at that point (stop and report).

### S0 result (2026-11-30, documentation check only; no build was run)
- Source: Expo's build-server infrastructure and npm-hooks pages. Every Android image, including `sdk-58`, has **JDK 17**; JDK 21 is listed on none. Installing one by `apt-get` in an `eas-build-pre-install` hook is the documented route for system dependencies, but whether `sudo` and a JDK 21 install work on the Android image is **not stated and not verified**. Whether platform `android-36` and `build-tools;36.0.0` are on the image is **not stated** either.
- Finding: the "JDK 21 exactly" rule belongs to JemRec's F-Droid reproducible-build goal (its `build.sh` comments). **DSA does not publish through F-Droid**, so it does not need byte-identical jars across machines.
- **Proposal (needs the owner's OK, changes PLAN D13):** compile the daemon with the **JDK 17 that the EAS image already has**, `--release 17` as JemRec does, drop the JDK 21 check from our copy of the script, and record the jar's SHA-256 per build in PROVENANCE.md. Remaining unknown: the android-36 `android.jar` and d8 on the image. First check is the S1 cloud build log; if they are missing the build step can fetch them with `sdkmanager`, or we fall back to the committed-jar option above.
- Not done: no trial build in the cloud (it would change `package.json`/`eas.json` and upload the project); it happens as part of S1, where a failure costs a build, not code.

### Plan change, 2026-12-01 (owner): Android Studio / local toolchain replaces cloud builds as the working loop
Cloud builds (EAS) stay only for release-like checks. From S2 on, compile, JVM tests, the daemon jar, install and logs run **locally**.
- **Why:** S2 (ADB pairing, launching the recorder) cannot be debugged from 15-minute cloud builds; local lets Claude run `gradlew` and the JUnit suites itself, which removes the largest "Not verified" gap.
- **Prerequisite (owner, one-time; not installed on this machine as of 2026-12-01, checked):** Android Studio (bundles a JDK), SDK platforms 36 (and 37 if offered), build-tools 36.0.0, platform-tools; `ANDROID_HOME` set. C: now has ~68 GB free, so the default location works; the SDK may sit on E: (38 GB) if preferred. Then `npx expo prebuild --platform android` (the gitignored `android/` folder) and a phone with USB debugging or an emulator (calls need a real SIM phone). I do not download or install the IDE without the owner's word.
- **Effect on D13:** locally the jar can be built with whichever JDK the Studio install provides; `--release 17` stays so the same jar builds on EAS (JDK 17). The jar SHA-256 recorded in PROVENANCE.md names the JDK used.
- **Effect on S0/S1 checks:** the S1 cloud build (`5d410cb1-…`) is kept as the first compile check of the module; its result is recorded when it finishes. Whether Expo's upload included the **uncommitted** `modules/dsa-recorder` is **unverified**; the local build removes the doubt.

### Verified couplings (mechanical, 2026-12-01; replaces the line-range survey in ANALYSIS §3 where they differ)
Method: every class name mentioned (comments stripped) by the kept set but outside it, over JemRec's source at `46acb30`. Counts are file-name mentions, so a Kotlin file with several top-level classes is approximate. Reproducible: a ~25-line Node script (not committed; rerun at port time).

**Daemon (Java), kept set as ANALYSIS §3.1.** Still referenced from kept code, i.e. each is a cut or a missing keep:
| Class (lines) | Referenced by | Decision (R1) |
|---|---|---|
| `AnswerMachine` (1,394), `Answering` (141), `AnswerSettings` (60), `AnswerEffects` (325), `AnswerTest` (208), `Greeting` (193) | `Main`, `Commands`, `CallWatch`, `Calls`, `CallDecisions`, `RecordingSession`, `Wakes`, `Custodian` | **Cut at every call site** (answering machine is not recording). This is the largest edit: 8 files |
| `Voip` (1,240) | `Commands`, `CallWatch`, `Calls`, `RecordingSession`, `PhoneCapture`, `Restarting` | **Cut** (messenger/Wi-Fi Calling mixer, D12); keep only what `PhoneCapture`/`Restarting` need for plain phone calls, decided from the code at S2 |
| `MonoCallCapture` (128) | `CallCapture` | Cut in R1 (D12); `Upsampler` is then unreferenced |
| `Tracking`, `Listener`, `Overlay`, `UsbDefault`, `SideCapture`, `Forwarding` | `Main`, `Commands`, `Shield`, `Checks`, `CallWatch`, `Calls` | Cut |
| `Reports` (178), `LevelTap` (69) | `Commands`, `RecordingSession` | **Open:** diagnostics; cut unless the readiness test (R-15) needs them; decided at S2 from the code |
| `CableWatch`, `KillWatch` | `Main` | Cut in R1 (R3) |
| **`PairingTimeout` (124), `DebuggingOff` (85), `WirelessOff` (62)** | `Commands`, `Custodian`, `Shield` | **KEEP.** ANALYSIS §3.1 listed them as "drop", which was wrong: *Keep paired* (D11), uninstall clean-up (`Custodian`) and "ask wireless off" after start (piece 1e) need them. Corrected here |
Unreferenced by the kept set: `AudioPlaybackCapture`, `AudioRawRecorder`, `AudioScene`, `GreetingPlayer`, `Hop`, `NotTaken`, `Upsampler` (drop; `Hop` confirmed unused by the kept set).

**App (Kotlin), pieces 1d/1e/1f.** The kept classes pull in much more than the analysis assumed:
- `Setup` (951) references `BackgroundKill`, `BatteryHealth`, `AutoStart`, `CallLogLookup`, `CallButton`, `UsbDefault`, `RecordingStore`, `RecordingMode`, `NotificationHealth`, `AudioAccess`, `CaptureDaemon`, `DebugNotificationCleaner`, `DeviceSkin`, `Reading`, `Prefs`, `NetworkRevive`, `RecorderSwitch` → **rewritten as a trimmed state machine** to the six states in PLAN 1d, not copied.
- `RecorderLifecycle` (360) references `CallMonitorService` (1,821), `RecorderKeepAlive`, `UsbDebuggingWatch`, `CableWatch`, `RecorderHealth`, `DebugSwitchesOff`, `NetworkRevive`, `StartWithoutWifi`, `StandDown`, `CallButton`, `RecorderSwitch` → **cut** to the single locked start path (D11/R3 items removed).
- `DaemonClient` (1,138) references `AnsweringMachine`, `CallTracking`, `Greeting`, `VoipApps`, `MonoCallsSetting`, `CoverageHistory`, `AudioStream` → drop those methods; keep `AudioStream` (1f).
- `DaemonLauncher` (545) references `AnsweringMachine`, `CallMonitorService`, `CallTracking`, `MonoCallsSetting`, `VoipApps`; `AdbTransport` references `NetworkRevive`, `PortChange`, `Reading`; `Revive`/`ReviveWorld` reference `PortChange`, `StartWithoutWifi`, `CableWatch`, `DebugSwitchesOff`, `Reading` → each trimmed; `PortChange`, `StartWithoutWifi` are **R3** (a pinned port) unless M1 shows they are needed.
- **Correction (2026-12-01, found when porting):** the `Reading` the kept files mention is `GlobalSettings.Reading`, an enum already inside a kept file, **not** the 331-line `ui/Reading.kt` (the UI state reader). That row was a name collision in the mechanical scan and nothing was ported for it. `Prefs` (42 lines) is ported once. A scan that matches names is a lead, not proof.
This confirms the risk in PLAN §4: 1d–1e are re-writes of trimmed logic against JemRec's tests, not copies. Estimate stays 2–3 weeks for R1; if S2 reads show more, it is re-planned at twice the figure.

### DRY rules for the port (apply to every S2/S3 file)
1. **One copy of each helper** (`Reading`, `Prefs`, constants): a kept file never carries its own duplicate of a shared one.
2. **Cut by removing the call site**, not by stubbing the removed class with a fake that keeps dead code alive; every cut is a numbered row in `PATCHES.md` with file and reason (as upstream does).
3. **Upstream package names are rewritten mechanically** (`com.jemcik.jemrec` → DSA's), scrcpy's `com.genymobile.scrcpy` stays so a diff against upstream stays a diff.
4. **Tests move with the code**: each kept upstream test is ported with it (it is the spec), not rewritten.
5. **No second implementation of anything the app already has**: `DsaInCallService` events, `Banner`, `ConfirmSheet`, `shareFile`, `localPrefs`, the module registry.

## 3. Order of work and device milestones
Each piece has its tests and a "done" line in PLAN §5 R1; this section fixes the **order** and adds checkpoints. A checkpoint is a stop-and-report inside R1, not a new gate: I report what ran and what did not, and the owner installs the build and tells me what happened.

| Step | Pieces | Checkpoint (what the owner can see) |
|---|---|---|
| S0 | 1b-0 EAS jar-build spike; decision on §2 fallback | Report only |
| S1 | **1a** module skeleton, constants, manifest, NOTICE/PROVENANCE; **1c** protocol + shared fixtures (the wire format first, so both sides are written against one definition) | Cloud build compiles; fixture tests green (JVM, needs JDK 21: otherwise **Not verified**) |
| S2 | **1b** daemon trim; **1d** ADB client, pairing, reduced setup; **1e** launcher and revive | **Milestone M1 (device):** a hidden "Recorder setup" screen pairs, starts the daemon and shows **ping OK / readiness test result** on a real phone. First real evidence for the unknown fleet; failing phones get an exact reason |
| S3 | **1f** collector, Ogg/Opus writer, atomic save, link rule | **Milestone M2 (device):** one real outgoing call from Telecalling and one incoming call, each yields a playable file; owner plays it in the phone's own player and says both sides / one / silent |
| S4 | **1g** TS layer + UI: `Recorder` interface, setup screen, status row, `prepareCall`, indicator, history entries incl. unlinked | **Milestone M3 (device):** full flow in the app, with the call allowed and warned when the recorder is down (Q7) |
| S5 | **1h** security pass: threat model, ADB key protection decision, manifest export check, log scan, "no raw number" scan | Report, AC-27 |

If M1 fails on most phones, work **stops there** and I report (that is the cheap "no" that R0 would have given, reached after S1–S2 instead of before).

## 4. Corrections to PLAN §5 R1 wording
- 1b: remove "mode returns to OFF after a recording" (conflicts with D6). Keep `Shield`, `Custodian`, `KeepPaired`.
- 1e: pre-call check stays (R-05); it never blocks the call.
- 1f/1g: "history entry (list only)" now includes **unlinked entries** for calls not placed from Telecalling.
- 1g: setup ends with the readiness test (R-15); unsupported phones show "Recording not supported on this phone".
- Audio routes (R-16) are an **M2/M3 acceptance dimension**, tested by the owner with the call script and judging table in [R0_RUNBOOK.md](R0_RUNBOOK.md) §6–7; mono mode and the Wi-Fi Calling mixer stay in R3 unless M2 shows they are needed.

## 5. Dependencies (approved at Gate A, from R1): `libadb-android`, BouncyCastle, Conscrypt. No other library. Versions pinned and recorded in PROVENANCE.md; `npm audit --audit-level=high` and the Gradle dependency verification step noted for the module.

## 6. Not in R1 (unchanged)
Boot/keep-alive/network/USB watchers, WorkManager, Wi-Fi Calling mixer, mono mode (R3, only if evidence demands); share/open/delete, storage warnings, silent/one-sided detection beyond the daemon's own marks (R2); upload to any server (Q11: none); any change to `modules/dsa-dialer` (a missing event triggers stop-and-report).

## 7. What the owner decides now
1. **Approve this R1 work plan** (and thereby the start of S0).
2. Accept the early device checkpoints M1–M3 (each needs a phone and the owner's report).
3. Note: if the §2 EAS spike fails, a decision on committing the daemon jar will be asked then.

## 8. Verification honesty
Until run: Kotlin/Java for the daemon, ADB pairing, recording and every device item are **Not verified**. The cloud build proves only that app Kotlin compiles. Nothing in R1 is marked passed without the command or device evidence recorded in `TEST_REPORT.md` / `VERIFICATION_REPORT.md`.
