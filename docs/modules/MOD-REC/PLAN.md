# MOD-REC Call Recording (both sides) — Plan

Draft for Gate A (2026-11-30). **No code is written until the owner approves this plan, [REQUIREMENTS.md](REQUIREMENTS.md) and [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md)** and answers the questions in [ANALYSIS.md §7](ANALYSIS.md). Estimates are mine, unmeasured, and exist so that work is stopped and re-planned at twice the figure (JemRec's own rule).

## 1. Decisions proposed

| # | Decision | Reason (DRY / safety) |
|---|---|---|
| D1 | New local Expo module **`modules/dsa-recorder`**: Kotlin (ADB client, setup, launcher, client, collector) + `shellserver/` Java source (trimmed daemon + patched scrcpy audio) + generated jar as an asset. **Separate from `dsa-dialer`**; TypeScript coordinates the two | Same pattern as MOD-DLR D1; modules independently testable |
| D2 | **Vendor a trimmed copy with provenance** (not a library, not the unmodified JemRec app) | `android/` is generated, so a composite build is fragile; ANALYSIS §5.1 |
| D3 | **Reuse `DsaInCallService` events**; drop JemRec's `CallTracker`, `CallMonitorService` wake handling, `CallTracking`, `TelecomAccount`, `CallLedger`, daemon `Tracking` | The default phone app already sees every call transition |
| D4 | **Link recording to lead by `{leadId, startedAtMs}`**, no call-log or contacts permission | Telecalling starts the call; avoids ~1,500 lines and two dangerous permissions |
| D5 | **No daemon-to-app wake**; collect after `onCallRemoved` (retry at 5 s and 15 s as JemRec does), on Telecalling open, and before the next call | Removes an exported, token-guarded service and the hard-coded component names |
| D6 | **Daemon mode AUTOMATIC for as long as the recorder is switched on; every outgoing and every incoming call on the phone is recorded** (owner decision 2026-11-30: "every incoming call", outgoing and incoming). No per-call mode switching, no ringing-time race, **no phone number read for matching** (the daemon's native behaviour). The recorder's on/off switch (R-04, "Stop recorder") is the only control. The recording is linked to a lead only when Telecalling placed the call (`{leadId, startedAtMs}`, D4); other calls are unlinked entries | Simplest design that does what was chosen; removes the number-matching and the in-memory-leads gap |
| D7 | **One save target (app-private), `.part` + atomic rename**, no journal, no MediaStore/SAF, no retention UI in R1 | Simplest sufficient; kill-mid-save is tested, not assumed |
| D8 | **One constants definition per side**, package from `context.packageName`, passed to the daemon by environment; names `dsa_rec_*`, `/data/local/tmp/dsa-rec-*`, labels `dsa-rec-daemon/client` | N-04; three package ids exist |
| D9 | **Shared protocol fixtures** are the single source of the wire format (edited once, read by both test suites) | JemRec's own DRY device for a protocol written on two sides |
| D10 | **TS `Recorder` interface** with `android` and `unavailable` implementations (same shape as `Dialer`); the reducer only gets `recording` status and `recordingId`; `Record` becomes an indicator | Screens stay platform-agnostic |
| D11 | **Keep `Shield`, `Custodian`, `KeepPaired` in R1**; boot/keep-alive/network/USB watchers in R3 | Without `Shield` the daemon dies when Wi-Fi drops; `Custodian` leaves nothing switched on after uninstall |
| D12 | **Mixer (Wi-Fi Calling) path and mono mode out of R1**, added in R3 only if R0 shows the fleet needs them | Avoids porting ~1,000 lines of `Voip` and the upsampler speculatively |
| D13 | **Build the jar from source in a build step**, no committed binary (Q10). **Amended 2026-11-30 (owner approved): compile with JDK 17** (what EAS images provide; `--release 17`), not JemRec's "JDK 21 exactly"; record each build's jar SHA-256 in PROVENANCE.md. Fallback if android-36 `android.jar`/d8 are missing on the image: fetch them with `sdkmanager` in the step, else stop and ask about committing the jar | JDK 21 was for F-Droid reproducibility, which DSA does not need; avoids an opaque blob |
| D14 | ~~R0 feasibility spike before any port~~ **Superseded 2026-11-30:** the owner skipped the separate JemRec test; feasibility is learned from R1's early device milestones M1–M3 ([R1_WORK_PLAN.md](R1_WORK_PLAN.md)) | Owner decision; accepted risk is building before knowing the fleet can record |

## 2. Files (expected)

New: `modules/dsa-recorder/{expo-module.config.json, android/build.gradle, android/src/main/{AndroidManifest.xml, java/expo/modules/dsarecorder/**}, shellserver/{build.sh|build script, src/**, tests/**, tests/fixtures/{protocol,handshake}.txt}, NOTICE.md, PROVENANCE.md}`; `src/features/telecalling/recording/{types,android,unavailable,index}.ts`; `components/{RecordingSetup,RecorderStatusRow,RecordingList,RecordIndicator}.tsx`; `__tests__/telecalling/recording*.test.tsx`, `__tests__/helpers/fakeRecorder.ts`.
Changed: `callState.ts` (`recording` status, `recordingId` on `CallLog`), `useTelecalling.ts` (prepare before dial, end hook), `ActiveDialer.tsx`/`CallScreen.tsx` (indicator), `HistoryPanel.tsx` (recording rows), `features/modules/registry` (guard), `docs/progress/IMPLEMENTATION_STATUS.md`, roadmap/sequence/CLAUDE.md §11 **only with the owner's approval**.
Not touched: other modules, design tokens, DSA-Web, `modules/dsa-dialer` (unless Q-level review finds a missing event; then a stop-and-report).

## 3. Layers and what crosses them

```
TS: Telecalling (leadId, call state)           ← DRY: reducer unchanged except 2 fields
 │  Recorder.prepareCall(leadId) → ok | notRecorded(reason)
 │  Dialer.placeCall(number, sim)  (unchanged, MOD-DLR)
 │  events: onRecording {state, recordingId?, mark?}
Kotlin (dsa-recorder): Setup/PairingService ─ AdbTransport ─ DaemonLauncher ─ DaemonClient ─ Collector ─ AudioStream→OpusOggWriter
 │  loopback 127.0.0.1, mutual HMAC (token in env)
Daemon (shell UID, app_process): CallWatch → Calls → RecordingSession → PhoneCapture(VOICE_CALL) → Encoder → .dat in /data/local/tmp
```

The number crosses only `Dialer.placeCall`; the recorder never sees it.

## 4. State table (what must happen)

| Situation | Behaviour |
|---|---|
| Ready, Telecalling call | `prepareCall` pings (and revives if down); records `{leadId, startedAtMs}`; call placed; the daemon records from dialling; on end collect, link to the lead, mark |
| Ready, incoming call or any other call | The daemon (mode AUTOMATIC) records from the answer; declined or missed calls produce no file; collected after the call and listed as an unlinked entry |
| Call placed from outside DSA, or DSA no longer the default phone app | **Still recorded**: the daemon watches the phone, not the dialer. Stated openly; "Stop recorder" is the off switch |
| Route changes during a call (speaker on/off, headset or Bluetooth plugged/unplugged) | The recording continues; the daemon's capture re-makes itself if a read fails; each route is an acceptance dimension (R-16); on phones that lose the other side on a route, mono mode (R3, likely) is the documented fix |
| Recorder down | One revive attempt (needs Wi-Fi unless a pinned port exists); if it fails → warn, call allowed, log "not recorded" (Q7) |
| Setup incomplete / unsupported / Android < 12 / Expo Go / iOS | Indicator hidden or "unavailable"; Call unchanged |
| App killed mid-call | Daemon keeps recording and collects nothing until the app returns; the file is collected at next open (no state to reset: mode is AUTOMATIC throughout) |
| Call ends, app in background | `DsaInCallService.onCallRemoved` collects at 5 s and 15 s; whatever remains is collected at next open |
| Collection killed mid-way | `.part` removed at start; daemon file still present → collected again; no duplicate |
| Two files for one call (call waiting, daemon restart mid-call) | Each file becomes an entry for the same call; part count shown; none lost |
| Call already up when daemon started | `_joined` name; entry marked "partial" |
| Silent / one-sided / empty / stopped early (`_early`) | Marked; kept; never presented as good |
| Storage low | Warn before the call; mid-call full → `_early` file, marked |
| Pairing expired | Daemon keeps running; next start refused → status "Needs pairing"; guided re-pair |
| Reboot / Wi-Fi lost | R1: status "Not running", manual start; R3: automatic revive; Wi-Fi loss alone does not stop it (`Shield`) |
| Telecalling off / default role released | Guard blocks or stops recording and offers "Stop recorder" (R-14) |
| Uninstall | `Custodian` cleans files and switches debugging off within minutes (only while the OEM switch is set on OPPO-family phones) |
| Emergency numbers | Not intercepted (MOD-DLR N-04); mode OFF; no recording |
| Permission removed after setup (notifications, `WRITE_SECURE_SETTINGS`) | Status reflects it; guided fix |
| Two apps trying to capture / OnePlus 12 second-capture hazard | DSA opens **no** capture of its own; no self-test during a call |

## 5. Phases (one gate after each; none starts without the owner's word)

### R0 — Feasibility spike (no repository code)
**Prerequisites:** owner answers Q1–Q4; a Windows machine with JDK 21, Android SDK 36, build-tools 36.0.0 (also unblocks MOD-DLR's never-compiled Kotlin); real phones of the fleet; free the C: volume (shell commands failed with ENOSPC during this analysis).
**Work:** build the fork unchanged (`./gradlew assembleDebug` via the Windows-capable route) → per phone: setup, *Self-test*, one real short call with the **MOD-DLR P1 build as default phone app**, play back; record both sides / one / silent, stereo or mono, Wi-Fi Calling, vendor switches. Optionally the same call with the stock dialer for comparison.
**Deliverable:** `R0_SPIKE_REPORT.md` (AC-01, AC-02). **Estimate:** 1–2 days plus device availability.
**Gate:** owner decides go / no-go / change of approach (e.g. D alternative) from the evidence. A "no" on the fleet ends the unit cheaply.

### R1 — Native recorder, setup, one recorded Telecalling call (local file)
Pieces, each with its tests and "done":
| Piece | Work | Tests / done |
|---|---|---|
| 1a Module skeleton, constants, manifest, provenance | module registered, constants (D8), permissions (N-06) with reasons, `tools:node="remove"` review, NOTICE/PROVENANCE | `expo-modules-autolinking` resolves; B-check for forbidden literals |
| 1b Daemon trim | cut dropped files/commands/couplings (ANALYSIS §3.1); parameterise package/env/paths; mode stays AUTOMATIC (D6, no return to OFF); keep `Shield`, `Custodian`, `KeepPaired` support; build step (D13) | trimmed daemon tests pass (AC-07), jar builds, size recorded |
| 1c Protocol + client | trimmed `DaemonClient`, handshake, shared fixtures (D9) | AC-06; handshake fixture test both sides |
| 1d ADB + setup + pairing service | `adb/*`, reduced `Setup` (states: notifications, Developer options, pairing, connecting, finishing, ready), `PairingNotification`/`PairingService`, `ShellGrant` | pure-Kotlin tests for `AdbdFinder/AdbdCheck/Setup.decide/ShellProof`; AC-08/09 on device |
| 1e Launcher + revive-on-demand | `DaemonLauncher`, `RecorderLifecycle` lock, minimal `Revive` (ping → start → ask wireless off), pre-call check | tests with fake world; device |
| 1f Collector | `AudioStream`, `PacketClock`, `OpusHead`, `OggPages`, `OpusOggWriter`, atomic save (D7), link rule (D4), marks | AC-14/15/16 with fakes; kill-mid-save test |
| 1g TS layer + UI | `Recorder` interface, setup screen, status row, `prepareCall`, indicator, history entry (list only) | AC-13, AC-19, AC-20 with the fake recorder |
| 1h Security pass | threat model section, ADB key protection decision (keystore wrapping evaluated; if it costs more than ~2 days or breaks `libadb`, stop and report), manifest export check, log scan | AC-27 |
**Estimate:** 2–3 weeks of work once the toolchain exists; Kotlin and the daemon are **Not verified** until run on a device. **Gate:** owner verifies setup and a recorded call on a phone.

### R2 — Telecalling experience
Mark detection (silent/one-sided/empty/early via the daemon's length and a decode-based level check ported from `AudioCheck`/`PcmDecoder` **only if** R1 shows the file alone cannot tell), history list with Share/Open and Delete (Q6), storage warning and mid-call full handling, MOD-SW guard (AC-17, 18, 22, 23). If in-app playback is wanted, `expo-audio` is proposed to the owner first. **Estimate:** about 1 week. **Gate:** owner.

### R3 — Hardening and fleet
`BootReceiver`, keep-alive job (WorkManager, owner-approved library), `NetworkRevive`, USB watchers, `RecorderWatch`, `BackgroundKill` advice, Wi-Fi Calling mixer path and mono mode **only if** R0 demanded them, vendor matrix, release build checks (R8 keep rules, 16 KB page alignment, APK size), device matrix (AC-24, 25, 26). **Estimate:** 1–2 weeks plus devices. **Gate:** owner; then the unit can be marked Completed.

## 6. Test and verification plan
- **Automated (A):** Jest with `fakeRecorder` for the wrapper, reducer fields, setup screen states, status row, indicator, history rows, "no raw number anywhere" scan (state, logs, reporting scrubber, file names); Kotlin JVM unit tests for pure logic (`AdbdFinder`, `AdbdCheck`, `ShellProof`, setup decision, link rule, atomic save with a fake file system, protocol parsers against the fixtures); daemon JUnit for the kept logic (JemRec's list in AC-07), compiled by a separate Gradle test module with JDK 21; `npm run check` unchanged.
- **Build (B):** module build, jar build, forbidden-literal grep, manifest export check, 16 KB alignment, `npm audit --audit-level=high`.
- **Manual (M, cannot be run by Claude):** every device item; report device, Android version, build, vendor switches, result. Anything not run is **Not verified**.
- **Not verifiable from the current machine:** compiling Kotlin/Java, any device behaviour. Both depend on the R0 prerequisites.

## 7. What the owner must do or decide
1. Answer Q1–Q13 (ANALYSIS §7) or confirm defaults; Q2 and Q3 are not technical and need the owner's own decision.
2. Approve the new native libraries (Q8) and the change to MOD-DLR's "Recording out of scope" and CLAUDE.md §11.
3. Provide the fleet list (Q4), a phone for R0 and a Windows toolchain (JDK 21, SDK 36), and free space on the C: volume.
4. Confirm the unit id MOD-REC and that it follows MOD-DLR P1 device verification (Q12).
