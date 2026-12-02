# MOD-REC Call Recording (both sides) — Analysis

> Status: analysis written 2026-11-30 on the owner's instruction: bring the call-recording feature of the forked **JemRec** project into Telecalling, **phone-call recording of both sides only** (no Google/Meet/messenger/VoIP recording, no answering machine). Awaiting owner review. **Nothing is implemented.**
> Evidence tags: **[V]** read in code or docs in this session (file:line given); **[K]** platform knowledge or a web source, to be confirmed on a device; **[I]** inference; **[R]** reported by JemRec's own docs from its author's measurements, not re-measured here.
> Sources: JemRec at `E:\Deepali\Internship\Araizona_Simplesphere\Projects\DSA\JemRec` (fork of `jemcik/JemRec`, HEAD `46acb30` "1.13.1", Apache-2.0). Two read-only code surveys (daemon, app) plus my own reading of `README.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md`, `NOTICE.md`, `app/build.gradle.kts`, `AndroidManifest.xml`, `shellserver/README.md`.

## 1. The core fact: why JemRec is built the way it is

| Fact | Source |
|---|---|
| Both sides of a cellular call are available only from the `voice-call` audio source, which needs `CAPTURE_AUDIO_OUTPUT` and `CAPTURE_VOICE_COMMUNICATION_OUTPUT`, signature-level permissions no ordinary app can hold. `com.android.shell` (the ADB shell UID) holds both | ARCHITECTURE.md:60-64 [V] |
| Android's own documentation says call capture needs a privileged app with `CAPTURE_AUDIO_OUTPUT`; no source found gives a **default-dialer exception**. Being the default phone app (MOD-DLR) therefore does **not** give DSA the call audio | [developer.android.com/media/platform/sharing-audio-input](https://developer.android.com/media/platform/sharing-audio-input), [source.android.com/docs/core/audio/concurrent](https://source.android.com/docs/core/audio/concurrent) [K] — confirmed on a device in phase R0 |
| JemRec's answer, with no root and no computer: the app pairs with the phone's **own Wireless debugging** (embedded `libadb-android`), uses that ADB session for a few seconds to launch a small Java **daemon** (`app_process`, shell UID) that watches calls and records them, then closes the session. The daemon outlives the session and talks to the app over an authenticated loopback socket | ARCHITECTURE.md:70-105, shellserver/README.md [V] |
| The daemon, not the app, writes the audio, because a vendor power manager froze the app and cut the tails of recordings (a 76.7 s call arrived as 14–44 s) | ARCHITECTURE.md:100-105 [R] |
| The app collects the finished file afterwards (`L` list, `F` fetch, `D` delete) and muxes scrcpy-framed Opus packets into an `.ogg` | Commands.java, Wire.java; AudioStream.kt, OpusOggWriter.kt [V] |

**Consequence:** there is no simpler route inside the app. Reusing JemRec's mechanism is the only no-root way found to record both sides, and it brings JemRec's one-time per-phone setup and its security trade-offs with it (§6).

## 2. Where DSA-MOBILEAPP is today [V]

| Fact | Source |
|---|---|
| Local Expo module `modules/dsa-dialer` (Kotlin): default-dialer role, SIM list, `placeCall`, `hangUp`, `onCallState` events, `DsaInCallService` (UI in-call service), notification buttons. **The Kotlin has never been compiled** (no JDK/Android SDK on the development machine) and P1 is not verified on a device | MOD-DLR VERIFICATION_REPORT §3 |
| TypeScript pattern: one `Dialer` interface, `native` / `system` / `simulated` implementations (`src/features/telecalling/dialer/`) | `types.ts`, `android.ts` |
| `Record` is a **visual toggle only** (`isRecording` in `callState.ts`, blinking dot in `ActiveDialer.tsx`/`CallScreen.tsx`); MOD-DLR R-05 excluded recording "owner to decide separately" | `callState.ts:22,127` |
| The call object never holds the raw number; the number goes to native only at dial time | `useTelecalling.ts:40-42`, MOD-DLR R-09 |
| `android/` is generated (git-ignored, Continuous Native Generation). Native additions must live in a local Expo module (autolinked) or a config plugin, never in `android/` | `.gitignore:10-12` |
| Android toolchain defaults: RN 0.88 libs `minSdk = 24`; app `compileSdk/targetSdk` from `rootProject.ext`; `reactNativeArchitectures` all four ABIs; new architecture on | `node_modules/react-native/gradle/libs.versions.toml:3`, `android/gradle.properties` |
| No login, no backend for Telecalling; leads and logs are in memory | status tracker, MOD-DLR ANALYSIS §4 |
| MOD-SW (module switches) exists; Telecalling off is already guarded while DSA is the default phone app | MOD-SW PLAN §4 |

## 3. What JemRec contains, and what phone-call recording actually needs

JemRec = Kotlin/Compose app (207 files, ~27,000 lines outside `ui/`) + Java daemon (`shellserver/`, 83 files incl. 24 files of a patched scrcpy audio fork). Most of it is **not** phone-call recording.

### 3.1 Daemon (`shellserver/src`) — classification [V], from the daemon survey

| Group | Files | Verdict |
|---|---|---|
| Entry, socket, auth | `Main`, `LoopbackServer`, `Handshake`, `Commands`, `Wire`, `Paths` | **KEEP, trim** (commands P A L F D E Q Z f S K C needed; T V N Y H G X B J I O U M R dropped) |
| Call watching and decisions | `CallWatch`, `CallStates`, `Calls`, `CallDecisions`, `Platform` | **KEEP, trim** (cut answering-machine and messenger hooks) |
| One call's recording | `RecordingSession`, `PhoneCapture`, `CallCapture`, `CallForm`, `CallPath`, `Quality`, `Restarting`, `RestartLoop`, `RestartPolicy`, `StallWatch`, `RecordingLoss`, `Closing`, `Pcm`, `Checks`, `Wakes`, `CallReport`, `PolicyUse`, `Shell`, `Nullable` | **KEEP** (`Checks`, `Platform`, `CallReport` trimmed; `Wakes` see §5.4) |
| scrcpy audio fork | `Workarounds`, `FakeContext`, `AndroidVersions`, `AsyncProcessor`, `audio/{AudioCapture,AudioCaptureException,AudioDirectCapture,AudioRecordReader,ChunkStamps,AudioConfig,AudioSource,AudioCodec,AudioEncoder}`, `device/Streamer`, `model/*`, `util/{CodecUtils,IO,Ln}`, `wrappers/{ServiceManager,ActivityManager}`, `IContentProvider` stub | **KEEP** (`AudioPlaybackCapture`, `AudioRawRecorder`: unreferenced, drop) |
| Mono, mixer | `MonoCallCapture`, `Upsampler`; `Voip` (only the mixer capture + policy parts of ~1,160 lines) | **OPTIONAL** — see Q9 |
| Survival and clean-up | `Shield` (keeps `adb_enabled=1`), `Custodian` (self-exit and clean-up after uninstall), `CableWatch`, `KillWatch` | `Shield` and `Custodian` **needed for reliability/safety** (§5.5; the daemon survey called them optional because the *code* can be cut, but without `Shield` the daemon dies when Wi-Fi drops — ARCHITECTURE.md:351-360). `CableWatch`, `KillWatch` optional |
| Diagnostics | `LevelTap`, `Reports`, `AudioScene`, `SideCapture`, command `R` | optional |
| Not phone-call | `Answering*`, `AnswerMachine`, `AnswerEffects`, `AnswerSettings`, `AnswerTest`, `Greeting*`, `Forwarding`, `NotTaken`, `Hop`, `Tracking`, `DebuggingOff`, `PairingTimeout`, `WirelessOff`, `UsbDefault`, `Overlay`, `Listener`, `Voip.Watch` | **DROP** |

Couplings that must be cut when dropping (each is a concrete edit, not a rewrite): `Main.java:157-198`, `Commands.java` (imports, ~10 commands), `Calls.java:36-38,97,112-150,167-197,242-278,288-331,355-396`, `CallWatch.java:68-69,77-84,132-164,229-303`, `CallDecisions.java:49-80,161-309`, `Checks.java:50-53`, `RecordingSession.java:59,178-248`, `Restarting.java:105,117`, `PhoneCapture.java:157,444`, `Wakes.java`, `Shield.java:88,107`, `Custodian.java:64-86,144`, `Wire.watch()`.

### 3.2 App (`app/src/main/java/com/jemcik/jemrec`) — classification [V], from the app survey

| Group | Verdict |
|---|---|
| `adb/*` (AdbIdentity, AdbTransport, AdbdFinder, AdbdCheck, MdnsLook, LoopbackProbe, ShellProof, Watchdog) ≈ 1.7k lines | **NEEDED** — the pairing/connection client |
| `setup/Setup.kt` (889), `setup/PairingNotification.kt`, `ui/PairingService.kt` (363: receives the 6-digit code typed into a notification, pairs, connects, finishes) | **NEEDED, trim** to the steps in §4.2 |
| `system/{ShellGrant, GlobalSettings, SystemProperty, AdbdState}` | **NEEDED** (`pm grant WRITE_SECURE_SETTINGS` with read-back; settings) |
| `recorder/{DaemonClient, DaemonLauncher, Revive, ReviveWorld, RecorderLifecycle, Triggers}` ≈ 3k lines | **NEEDED, trim** (client protocol; stage jar and launch; the one locked start path) |
| `recordings/{DaemonFile, RecordingSaver, SavePlan, SaveJournal, RecordingStore, …}` + `audio/{AudioStream, OpusOggWriter, OpusHead, PacketClock, OggPages}` | **NEEDED in part** — collecting and muxing. `RecordingSaver` (1,336) + `SavePlan` (460) are mostly call-log lookup, "whose calls to keep", Honor naming, SAF/MediaStore and crash journal (§5.3 replaces these) |
| `capture/CallMonitorService` (1,820), `CallTracker`, `calls/{CallTracking, TelecomAccount, CallLedger, CallLog*, CallMatch, CallRules, …}` | **Replaced** by DSA's own `DsaInCallService` (§5.2) |
| Keep-alive: `RecorderKeepAlive`, `BootReceiver`, `NetworkRevive`, `UsbDebuggingWatch`, `UsbState*`, `RecorderHealth`, `BackgroundKill`, `KeepPaired`, `StartWithoutWifi`, `PortChange` | **Phase R3** (§5.5), `KeepPaired` in R1 |
| Compose UI (62 files), themes, answering, playback, trash, retention, share/m4a, waveform, messenger/VoIP, record prompt, call button overlay, QS tile, self-test | **DROP** |
| Dependencies: `libadb-android 3.1.1` (+ `spake2-android`), `bcprov/bcpkix-jdk15to18 1.87`, `conscrypt-android 2.9.0`, WorkManager (R3 only); Compose/media3 not needed | see §6, §7 |

Rough size after cutting **[I]**: ~5–6k lines of Kotlin and ~7k of daemon Java ported, against ~27k + ~15k in JemRec today.

## 4. How it works for the user, phone call only

### 4.1 Per-call behaviour [V]
- Daemon watches the phone state itself (`TelephonyCallback`), independent of the app. Outgoing = off-hook with no earlier ring; **a recording starts at dialling, not at the far end's answer** (Commands.java `K` exists for this; CallStates.java:192-205). A call already up at daemon start is "joined".
- End is confirmed by audio mode, not only by IDLE (Google Phone reported IDLE mid-call) — CallStates.java:255-272.
- Modes: OFF (0), AUTOMATIC (1), ON_DEMAND (2) via env `JEMREC_MODE` or command `E` (Main.java:250-267).
- Capture: `AudioSource.VOICE_CALL`, 48 kHz stereo, Opus (`MediaCodec` "audio/opus", default 32 kbit/s), scrcpy framing in `/data/local/tmp/jemrec_rec_<startMs>[_joined]_in|_out.dat`, shell-owned, umask 0077 (RecordingSession.java:172, Paths.java, Main.java:150).
- Failure handling [V]: failed reads re-made up to 3 times/min then every 10 s; 5 s stall declared and recovered; file renamed `_early<ms>` if the encoder ended before the call; fetch length sent first so a cut transfer is detected; list ends with `end <count>`.
- Channels [R]: Honor keeps the two sides apart (you left, other right); a Pixel gives one mix in both channels; a OnePlus Nord CE 2 Lite gave only the owner's voice until *mono* was switched on; Galaxy S23 over Wi-Fi Calling plays through the mixer and needs a second capture path (Android 14+); a second voice capture beside the call's on a OnePlus 12 lost the owner's side.
- **"Both sides" is hardware-dependent.** JemRec's authors state this plainly (README.md:257-263). Six phones are known to work (Honor Magic 8 Pro, Galaxy S20/S23/M34/A17, a OnePlus on LineageOS). No claim can be made for the telecallers' phones before they are tested (R0).

### 4.2 One-time setup per phone (user steps) [V from SETUP.md and Setup.kt]
1. Allow notifications. 2. Answer two questions (hide the debugging notification; keep pairing). 3. Enable Developer options (7 taps). 4. On Wi-Fi, switch on **USB debugging and Wireless debugging**, choose "Always allow" for the network. 5. OPPO/OnePlus/realme: switch on *Disable system optimization*; Xiaomi: *USB debugging (Security settings)*, otherwise the `pm grant` is refused. 6. In Wireless debugging → "Pair device with pairing code", pull down the notification shade and type the 6-digit code into the app's notification (typing inside Settings does not survive: the code dialog closes when focus changes). 7. The app finishes: grants itself `WRITE_SECURE_SETTINGS`, launches the daemon, closes the ADB session.
Android forgets the pairing after **7 days** unless *Keep paired* is on (writes `adb_allowed_connection_time=0` through the daemon; ARCHITECTURE.md:4402-4458).

### 4.3 After a restart, Wi-Fi loss, kill [V from ARCHITECTURE.md and the app survey]
- Reboot kills the daemon; rebuilding it needs Wi-Fi (or an opt-in tcpip port). The app re-arms a job on `BOOT_COMPLETED`. If the phone suppresses boot broadcasts (e.g. Honor auto-launch off), nothing returns until the app is opened.
- Wi-Fi loss: the daemon survives **only because USB debugging stays on** (it keeps `adbd` alive); `Shield` re-asserts it every 10 s.
- App killed: the daemon survives. App force-stopped: its jobs and boot receiver are gone until it runs again.

## 5. Design analysis for DSA-MOBILEAPP (DRY)

### 5.1 Port as a local Expo module, not as a copy of the app
New `modules/dsa-recorder` (Kotlin + `shellserver/` Java source + generated jar asset), **separate from `dsa-dialer`**, coordinated from TypeScript. Reasons: matches the approved pattern (local module + one TS wrapper, MOD-DLR D1/D3); the two modules stay independently testable; no Kotlin cross-dependency. JemRec's Compose app, themes and UI are not ported.

Alternatives weighed:
| Option | Verdict |
|---|---|
| A. Vendor a trimmed copy inside the module, with provenance (`NOTICE`, `PROVENANCE.md` listing upstream commit and every deviation, as scrcpy's `PATCHES.md` does) | **Recommended** |
| B. Turn the fork into a library (AAR + jar) and consume it from DSA | Duplicates nothing, but `android/` is generated, so wiring a composite build needs a config plugin; the fork would have to be restructured into modules first. Higher risk, more moving parts |
| C. Install the unmodified JemRec app next to DSA and integrate by files | Two apps to deploy and pair; no link between a lead and a recording except by file time; no control from Telecalling. Useful **only as the R0 spike** |
| D. Server-side recording through cloud telephony (carrier/provider records the call) | Avoids per-phone setup and shell privilege, but replaces the phone-dialer architecture (MOD-DLR) and needs DSA-Web and a provider. Not what was asked; named for completeness |

### 5.2 Reuse DSA's own call events instead of JemRec's call tracking
JemRec needs `CallTracker` (a non-UI `InCallService`), `CallMonitorService` wake handling, `CallTracking`, `TelecomAccount` and `CallLedger` to know when a call was answered, ended and with whom. DSA is the default phone app, so **`DsaInCallService` already receives `onCallAdded/onCallRemoved/onStateChanged`** [V]. The daemon's `Tracking` (appops `MANAGE_ONGOING_CALLS`) is therefore dropped. Recording still starts at dialling; trimming to the answer time is optional later (the app knows `connectTimeMillis`).

### 5.3 Know the lead without reading the call log
JemRec identifies "who was it" via `READ_CALL_LOG`/`READ_CONTACTS` and ~1,500 lines (`SavePlan`, `CallLogLookup`, `CallMatch`). Telecalling already knows the lead: it starts the call. Plan: the TS layer records `{leadId, startedAtMs}` at dial, the native layer links the daemon file whose start time falls in the call window, and the link is the file's metadata. **No `READ_CALL_LOG`, no `READ_CONTACTS`**, no phone number stored or logged (MOD-DLR R-09). Needs a rule for edge cases (two files for call waiting, daemon joined a running call); defined in PLAN §4.

### 5.4 No daemon-to-app wake
JemRec's daemon wakes the app with `am start-foreground-service` to an **exported** service guarded by a token (Wakes.java:15-134, manifest:421-435). In DSA the app collects (a) shortly after `onCallRemoved` (JemRec itself retries the reconcile at 5 s and 15 s), (b) when Telecalling opens, (c) before the next call. This removes the exported service and the hard-coded component names, and keeps the daemon's own recording independent of the app. Cost: the "recording stopped early / silent" notification arrives at collection time, not mid-call. `Wakes` and the `Calls`/`RecordingSession` call sites are stubbed or removed.

### 5.5 Reliability: what R1 includes, what waits
| Mechanism | Problem | Plan |
|---|---|---|
| `Shield` (daemon) | Wi-Fi loss kills `adbd` and the daemon unless USB debugging is on | **R1** |
| `Custodian` (daemon) | After uninstall the daemon exits, deletes its files and turns debugging off, so nothing is left switched on | **R1** (safety) |
| `KeepPaired` | Pairing silently expires after 7 days | **R1** |
| Start/revive on demand (`Revive`, `DaemonLauncher`, `RecorderLifecycle`) | Daemon not running | **R1**: "Start recorder" when the app finds it down, and a **pre-call check** |
| `BootReceiver` + keep-alive job + `NetworkRevive` + `UsbDebuggingWatch` + `UsbStateWatch` | Self-healing without anyone opening the app | **R3** (adds WorkManager, a library needing owner approval) |
| `RecorderWatch` (5 s ping mid-call), `RecorderHealth`, `BackgroundKill`, `CableWatch`, `StartWithoutWifi`, `PortChange` | Edge failures | R3, only if device testing shows the need |

### 5.6 Saving: one target, atomic, no journal
JemRec's saver supports a picked folder, MediaStore and app-private storage, a crash journal (`SaveJournal`, added after kills mid-save produced duplicates and hidden rows), retention, trash and Honor-specific names. DSA needs **one** target. Proposal: app-private `getExternalFilesDir("recordings")` (not visible to other apps, no storage permission), written to a `.part` file and **atomically renamed**; the daemon's copy is deleted only after the rename; leftover `.part` files are removed at start; a leftover daemon file is collected again. This is simpler than the journal for the same guarantee *for this single target*; the plan tests "process killed mid-save" explicitly instead of assuming it. Format stays Ogg/Opus via `MediaMuxer` (API 29+; feature requires 31+ anyway).

### 5.7 Parameterise identifiers (JemRec is full of them)
All identifiers in the daemon survey §6 and app survey §7 tied to `com.jemcik.jemrec` (`APP_PACKAGE`, wake component, nine intent actions, env names `JEMREC_*`, file names `jemrec_rec_*`, `/data/local/tmp/jemrec-*`, handshake labels, port 28472, prefs file, channel ids, MediaStore `JemRec`, cert subject `CN=JemRec`) become **one constants definition per side** derived from `context.packageName`, passed to the daemon by environment; DSA builds have three package ids (`com.example.dsamobile`, `.staging`, `.dev`), so no literal package name may remain. Handshake labels are part of the wire proof and the shared fixtures; they change together on both sides.

### 5.8 One protocol definition
JemRec writes the protocol twice (app and daemon) and ties them with `shellserver/tests/fixtures/{protocol,handshake}.txt`, read by tests on both sides. Keep exactly that: the fixtures are the single source; the trimmed command set is edited there once.

### 5.9 TypeScript side (follows the Dialer pattern)
`src/features/telecalling/recording/{types,android,unavailable,index}.ts`: one `Recorder` interface (`isSupported`, `setupState`, `startSetup/…`, `prepareCall`, `onRecording` events, `list`, `share`, `delete`) with an Android implementation and an `unavailable` one for iOS/Expo Go/Android < 12 (screens never branch on platform). The reducer keeps only a tiny `recording: 'off'|'on'|'unavailable'` on the active call and the call log gains a `recordingId`; the existing `Record` toggle becomes a **real status indicator**, not a switch. Existing shared UI is reused (`Banner`, `ConfirmSheet`, `SimPicker`-style sheet, `shareFile`, `localPrefs`); setup instructions are one TS component, the native side exposes only state and events.

### 5.10 Which calls are recorded
The daemon records every call on the phone while its mode is AUTOMATIC. DSA owns all calls (default phone app), so recording must not capture personal or non-lead calls. Mechanism: daemon mode is **OFF by default**; before dialling a Telecalling lead the app sets AUTOMATIC (`E`, awaited before `placeCall`) and sets OFF when the call ends (JemRec already supports changing mode at runtime). This is a deterministic ordering, unlike ON_DEMAND, which would lose the first seconds. If the daemon is unreachable the app does **not** pretend to record; the call still goes ahead (owner answer to Q7).

**Amendment 2026-11-30 (owner: outgoing and incoming, any audio route).**
- *Incoming.* The daemon decides at off-hook (answer). For an incoming call the app must set AUTOMATIC **while it is still ringing** (`DsaInCallService` `STATE_RINGING`, awaited), so the first seconds are not lost. Whether to record only incoming calls **from leads** or **every incoming call** changes how: leads-only needs the caller's number matched to a lead on the phone (MOD-DLR R-13 allows matching "never displaying the number"; today `DsaInCallService` deliberately never reads it, so this adds a native read of the number, kept in memory for the match only). Leads are **in memory only** today (reset on restart, no backend until P3), so after a restart the match list is empty and an incoming lead call would not be recognised. Recording every incoming call has no such gap but records personal calls too. Pending owner answer.
- *Audio route.* The call capture is taken from the telephony audio path, not from the earpiece or the headset, so in principle the route does not matter; in practice the other recorders report losing the other person on **loudspeaker** (ShizuCallRecorder #57, OnePlus Nord CE 5G) and on **earpiece and Bluetooth** (#130, Galaxy S20+), fixed by asking for 16 kHz mono (ARCHITECTURE.md:2351-2361) [R]. Wired or Bluetooth headsets are not separately covered by JemRec's own measurements. So the route is now an explicit test dimension: earpiece, loudspeaker, wired headset, Bluetooth headset, on each phone model, and mono mode moves from "maybe" to "likely needed" (Q9).

## 6. Risks and conflicts

| # | Risk / conflict | Handling |
|---|---|---|
| 1 | **Security.** USB debugging stays on while the recorder is on; the app holds `WRITE_SECURE_SETTINGS` and an unencrypted ADB private key (`adb_private_key.der`) that, with a valid pairing and Wireless debugging on, opens a **shell as UID 2000**; the daemon token is on the ADB command line; `libadb-android` "has never had a security audit" (NOTICE.md). On a phone that holds borrowers' data this is a larger attack surface than a normal app | Company-owned phones only; Q3 needs an explicit owner decision; mitigations: no `READ_CALL_LOG`, app-private storage, `Custodian`, no exported wake service, keystore-wrapping of the ADB key evaluated in the plan (R1 spike), shell access documented in a THREAT_MODEL section of PLAN |
| 2 | **Both sides is not guaranteed** per phone model | R0 spike on the real fleet before any code |
| 3 | **Consent / legal.** JemRec "warns nobody"; consent rules differ by place (one-party, all-party, spoken notice) | Not a coding question: Q2. The app will show a clear recording indicator to the telecaller; any caller notice is a script/policy matter for the owner; no legal conclusion is drawn here |
| 4 | **Android ≥ 12 only** (`d8 --min-api 31`; "Android 12 is where the shell-side capture approach starts working") | Feature gated at run time; DSA's module minSdk is 24 so nothing else changes. `libadb-android` may declare a higher `minSdk`/no `targetSdk`: first build will show it; do **not** assume (it forced JemRec to `tools:node="remove"` three implied permissions, manifest:42-68) |
| 5 | **Hidden-API/reflection on newer Android** (`Platform`, `Workarounds`) | Upstream tested Android 12, 13, 16, 17 emulators and the Honor on 17 [R]; DSA re-runs on its fleet |
| 6 | **Vendor behaviour** (OPPO/OnePlus/realme permission monitoring; Xiaomi switch; Honor/Huawei/Xiaomi/Samsung background kills; boot broadcast suppression) | Setup names the switch per vendor; R3 matrix |
| 7 | **Never verified here**: no JDK/Android SDK; MOD-DLR's Kotlin is also uncompiled; the C: volume was full during this analysis (shell commands failed with ENOSPC) | R0 and prerequisites below; every Kotlin/daemon item is **Not verified** until built on a device |
| 8 | **Build toolchain**: the daemon jar needs **JDK 21 exactly**, `android-36.jar`, build-tools 36.0.0, `javac --release 17`, `d8 --min-api 31`; `build.sh` uses `shasum`, `find`, `wc` (untested on Windows) | Q10; default: a build step through Git Bash, failing with a clear message when the toolchain is missing |
| 9 | **New libraries** (CLAUDE.md §7): `libadb-android` (taken under Apache-2.0 of its dual licence), `bcprov`/`bcpkix`, `conscrypt-android` (+ transitive `spake2-android`); WorkManager in R3 | Gate A approval needed; each with licence in NOTICE |
| 10 | **Conscrypt in a React Native app** (bundled `conscrypt-android` beside OkHttp/platform TLS), 16 KB page alignment (2.5.3 failed, 2.9.0 passes), APK size (unshrunk JemRec 38 MB, shrunk < 7 MB; DSA's will differ) | Verified at first build with the JemRec checks (`check_16k_pages.py` ported) — **unknown** until then |
| 11 | **Storage**: ≈ 12–14 MB per hour at the default bitrate [R] | Retention is Q5; no proactive free-space check exists upstream (RecordingSession terminates and renames `_early`) — add one |
| 12 | Conflicts with project docs | MOD-DLR R-05/out-of-scope "Recording" and CLAUDE.md §11 ("only fixes … authorised") must be changed by the owner's decision at Gate A; push notifications unaffected (no FCM; local notifications only) |
| 13 | **MOD-SW**: switching Telecalling off must not leave a running daemon or default-phone role without a way back | Reuse the MOD-DLR guard; add "recorder off" on switch-off |
| 15 | **What permanent USB debugging affects on a phone** (owner's "if it will not affect anything"): banking and some other apps may refuse to open while Developer options or debugging is on (JemRec FAQ, README.md "My banking app won't open"); an authorised computer can open a shell over a cable, and a computer paired with Wireless debugging can from the same Wi-Fi (ARCHITECTURE.md:4344-4352); Android shows a "debugging connected" notification during each start; after a restart nothing records until Wi-Fi is available and the app has run; on phones with a screen lock a data-mode USB default can stop the recorder at each lock (ARCHITECTURE.md:860+, README.md "Why aren't calls recorded while my phone is locked?"). Company-owned phones that do not need banking apps accept this; this is stated to the owner so the "no effect" condition is judged knowingly | Owner informed in the closing message of 2026-11-30; policy: company-owned phones only |
| 2a | **Unknown, varied fleet** (owner answer Q4) means any model may fail to record one or both sides, and no list exists | Setup ends with a **readiness test** (the daemon's own capture check, as JemRec's Self-test) and the first real call shows a quality mark; a phone that fails is shown "Recording not supported on this phone", never "recording". R0 is run on a representative sample the owner supplies, not on a full list |
| 14 | The daemon runs after the app is closed or uninstalled | `Custodian` plus an explicit "Stop recorder and turn debugging off" action in settings |

## 7. Open questions for the owner (defaults in brackets; none assumed silently)
**Owner answers, 2026-11-30:**
- **Q1 — answered: every outgoing AND every incoming call, whatever the audio route (earpiece, loudspeaker, wired or Bluetooth headset).** The owner chose "every incoming call" over "incoming from leads only". Effect: the daemon stays in AUTOMATIC mode (PLAN D6); personal calls on the phone and calls made outside DSA are recorded too; no phone number is read for matching. **§5.10's per-call mode switching and the "incoming from leads" discussion below are superseded by PLAN D6.**
- **Q3 — answered: yes, on company-owned phones**, with the condition "if it will not affect anything". It does have effects, listed in §6 row 15; the owner is told before Gate A.
- **Q4 — answered: not specific; staff use many different phones.** Consequence: no fixed device list, so R0 becomes a **per-model compatibility check plus a readiness test built into setup** (§6 row 2, PLAN R0/R1), and an unsupported phone must be reported as such, not assumed to work.
- **Q7 — answered: the call still goes ahead** when the recorder is down; warn and log "not recorded".

Q1 Which calls: [see answer above].
Q2 Consent and legal position, and whether the app must play or show a notice: [owner/legal decide; app shows a recording indicator only].
Q3 Accept USB debugging always on and shell-capable key on company phones: [answered yes, company-owned phones only].
Q4 The fleet: [answered: varied; no list].
Q5 Recording retention and logout: [keep on the phone until a retention rule is set; not wiped by logout until upload exists].
Q6 Playback: [share/open in the phone's player via `expo-sharing`]; or approve `expo-audio` for in-app play.
Q7 Recorder down at dial time: [warn and still allow the call; the log shows "not recorded"] / block the call.
Q8 Approve the new libraries in §6 row 9.
Q9 Wi-Fi Calling mixer path and mono mode: [not in R1; added only if R0 shows the fleet needs them].
Q10 Daemon build: [built from source at build time, no committed binary] / commit a prebuilt jar.
Q11 Upload recordings to DSA-Web: [out of scope; separate backend unit and DSA-Web session, needs login P3].
Q12 Unit ID and dependency: [MOD-REC, after MOD-DLR P1 is verified on a device].
Q13 Provenance: [Apache-2.0 retained, NOTICE entries for JemRec, scrcpy, libadb-android, BouncyCastle, Conscrypt, upstream commit `46acb30` recorded].

## 8. Not determined
Behaviour on the owner's phones; whether `VOICE_CALL` capture works when a **third-party default dialer** owns the call (expected, because Telecom/audio mode are the same as with stock dialers, but not tested — R0 tests it with the MOD-DLR P1 build); `libadb-android` minSdk and its interaction with React Native 0.88 / Expo SDK 58 / AGP / Kotlin versions; real Windows behaviour of `build.sh`; whether the daemon survey's classification of a few unread classes (Answer*, Greeting*, Listener, Overlay, PairingTimeout, UsbDefault, WirelessOff, NotTaken) holds (read from headers and usage only); the app survey's untested-portability judgement of JemRec's unit tests.
