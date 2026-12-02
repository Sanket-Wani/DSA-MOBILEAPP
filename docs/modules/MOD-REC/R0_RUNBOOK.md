# MOD-REC R0 — Feasibility spike runbook

Prepared 2026-11-30 after Gate A. **R0 writes no repository code.** It is done by a person with phones; Claude cannot run any step that needs a phone. Results go into [R0_SPIKE_REPORT.md](R0_SPIKE_REPORT.md) (AC-01, AC-02, AC-31). R0 does not start until the owner says so.

> **Update 2026-11-30:** the owner decided **not to test the separate JemRec app**. Part A is skipped; recording will be tested directly in DSA after implementation (R1), and results compared then. §4 to §9 (route matrix, judging, clean-up) stay valid for those DSA tests. The risk accepted: a phone that cannot record both sides will only be discovered after the port is built.

## 1. What R0 must answer
1. On the phones the team really uses, does the **unmodified JemRec** record **both sides** of a call? (the upstream authors say this is hardware-dependent, README.md:257-263)
2. Does it still work when **DSA (MOD-DLR P1) is the default phone app** instead of the stock dialer? (never tested by anyone; expected to, because call audio is handled by Telecom, not the dialer)
3. Does it work for **outgoing and incoming** calls on **earpiece, loudspeaker, wired headset, Bluetooth headset**?
4. Which phones need extra switches (OPPO/OnePlus/realme, Xiaomi, background limits), and how long is setup?
5. Does the phone need **mono mode** or the **Wi-Fi Calling** path (decides Q9, D12)?
Outcome: a go / no-go / change-of-approach decision by the owner (PLAN §5 R0).

## 2. Prerequisites (corrected: R0 needs less than first stated)
| Need | For | Notes |
|---|---|---|
| 3–6 **Android 12+ phones** with a SIM, covering different makes (Samsung, Xiaomi/Redmi, OPPO/realme/OnePlus, Vivo, Motorola, Honor, Google if available) and, if possible, VoLTE and Wi-Fi Calling | all parts | Company-owned or test phones. **Not personal phones**: setup leaves USB debugging on |
| A second phone or a colleague who agrees to take test calls | calls | Use own/test numbers only. **No real borrower or customer calls**; recordings contain voices and are deleted afterwards |
| Wi-Fi (the phone and nothing else), a wired headset and a Bluetooth headset | setup, routes | Wireless debugging works only over Wi-Fi |
| **The JemRec APK** (the newest release of the upstream project, or the F-Droid build). **No build, no JDK and no Android SDK needed** for Part A | Part A | The owner downloads it; verify the signing certificate against the SHA-256 printed in JemRec's README (`apksigner verify --print-certs`), or take it from F-Droid. Record the version installed |
| A **DSA development build** with the MOD-DLR P1 dialer | Part B | Two ways: (a) cloud: `eas build --profile development --platform android` (an Expo login, `eas.json` has the profile; no local toolchain); (b) local: `npx expo run:android` (needs JDK and the Android SDK). **The dialer's Kotlin has never been compiled**; the first build may fail on small errors. Fixing them is a MOD-DLR fix that the owner must request before I touch it |
| Free space on C: | this machine's shell tools | Full during analysis; clear it before any local build |
If no DSA build exists yet, do **Part A first** and Part B when the build works; a Part A failure already ends the question for that phone.

## 3. Rules for the test
- Never record a real customer call. Use own numbers and agreed participants.
- Delete every recording at the end; never commit audio, never put it in the repository.
- Note what each phone shows; never guess. "Not tested" is a valid result.
- One phone at a time; reboot status noted.

## 4. Part A — baseline: JemRec with the stock dialer (per phone)
1. Install JemRec; open it; follow its own setup (it walks through each step). **Time it** and write down every step that was confusing or failed. Choose "Keep paired" = **yes** (what the product would do) and "Hide debugging notification" = either, noted.
2. Vendor switches: OPPO/OnePlus/realme *Disable system optimization*; Xiaomi *USB debugging (Security settings)*; allow auto-start/battery exemptions where JemRec asks. Note which were needed.
3. Settings → Diagnostics → **Self-test** (not during a call). Note PASS/FAIL and its wording.
4. Set recording to **Record every call**. Leave quality default.
5. Run the **call script** below for each cell of the route matrix (§6). Play each recording in JemRec and judge it (§7).
6. If a route loses one side: Settings → Troubleshooting → **Phone calls in mono** on, repeat that route once, note the result. Then switch it off.
7. If the phone supports Wi-Fi Calling: switch it on, repeat one outgoing and one incoming call, note result.
8. Extras, once per phone: call with the **screen locked** (note the Default USB configuration advice if the recorder stops), **Wi-Fi off** during a call, then a **reboot**: does it record again, how long after, what did the user have to do?
9. If a recording is wrong: Settings → Diagnostics → **Copy a report** immediately after the call; keep it (it contains no numbers or names per JemRec's docs; check before sharing).

## 5. Part B — JemRec with DSA as the default phone app
1. Install the DSA development build. Open Telecalling, press Call on a lead whose number is **your own test number**; accept "make DSA your phone app", allow phone permissions, choose the SIM. (Without P1 working, stop and report; this is the MOD-DLR verification.)
2. Keep JemRec installed, set up and in Record every call mode from Part A.
3. Run the **same call script and route matrix** with DSA placing/answering the calls. Incoming calls are answered through DSA's notification (Answer / Decline); note whether answering works.
4. Judge the recordings as in §7 and compare with Part A for the same phone.
5. Release the default phone app afterwards (Settings → Default apps → Phone app) and note that the phone dialled normally again.

## 6. Route matrix and call script
For each phone and Part (A, B): outgoing and incoming × earpiece, loudspeaker, wired headset, Bluetooth headset = **8 calls**, 30–45 seconds each.
Script, both people reading aloud: person on the phone under test counts "one to five" alone (other silent, 5 s); the other person counts "six to ten" alone (5 s); then both say "both talking" together for 5 s; the person under test says the route name ("earpiece", "speaker", "wired", "bluetooth").
Keep the phone still and the room quiet; on loudspeaker keep the normal volume.

## 7. How to judge a recording
Play it in JemRec, with headphones, once per channel if needed (JemRec's setting *Both sides in both ears* off plays each side in its own ear).
| Verdict | Meaning |
|---|---|
| **Both** | The phone user's voice and the other person's voice are both clearly audible for their parts |
| **Only me** / **Only them** | One voice missing for its whole part |
| **Silent** | No audio |
| **Partial** | Starts late, ends early, gaps (note where) |
| **No file** | Call not recorded (note any notification) |
Also note: stereo separation (which voice in which ear), loudness, a short time-to-start gap (recording begins at dialling for outgoing).

## 8. Per-phone record (fill one row per phone and part)
Make and model; Android version and build/skin; SIM type (VoLTE/Wi-Fi Calling); JemRec version; setup minutes; extra switches; Self-test result; 8 route results (A) and 8 (B); mono needed (Y/N, which route); Wi-Fi Calling result; locked-screen, Wi-Fi-off, reboot results; surprises. The template is in the report file.

## 9. Clean-up (every phone)
Delete the test recordings (JemRec's trash too). In JemRec: turn recording off. Uninstall JemRec (the recorder notices within a few minutes and switches debugging off and removes its files, except on OPPO/OnePlus/realme unless the switch stays set). Then check Developer options: USB debugging and Wireless debugging **off**, and Wireless debugging → Paired devices has no JemRec entry. Release DSA as the default phone app.

## 10. Proposed go / no-go (for the owner to confirm or change)
- **Go** for the port if, on the sampled phones, a clear majority record **both** on **earpiece and loudspeaker** (outgoing and incoming) under **Part B**, and failures are either fixed by mono mode or are phones that can be listed as unsupported.
- **Change approach** (ANALYSIS §5.1 option D, server-side recording through a calling provider) if most phones fail or Part B fails while Part A passes (then the dialer, not the phone, is the problem and needs study before anything is ported).
- **No-go** if recording both sides is not reliable on the phones the team actually uses.

## 11. What I will do when R0 results arrive
Read the filled report, update ANALYSIS §6/§8 and decisions Q9, D12, state the supported/unsupported list and the setup-time estimate, and propose the R1 start (or the alternative). I will not start R1 without the owner's word.
