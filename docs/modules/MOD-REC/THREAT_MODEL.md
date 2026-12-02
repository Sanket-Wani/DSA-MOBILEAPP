# MOD-REC — Threat model and ADB key decision (R1 piece 1h, AC-27)

Written 2026-12-01 from reading the code. Mechanical checks are marked **Checked**; everything else is a judgement or **Not verified**.

## Assets
| Asset | Where it lives |
|---|---|
| Call audio (both sides) | Recorder's scratch files in `/data/local/tmp` (mode 600, umask 077 in `Main.java`), then app-private `filesDir/recordings` |
| ADB private key (the pairing) | App-private `filesDir`, `adb_private_key.der` (plain DER file) |
| Loopback token | App preferences (`dsa_recorder`), 24 random bytes as hex |
| Link of a recording to a lead | The lead id in the saved file name. No phone number is read or stored |

## Threats and what answers them
| # | Threat | Answer | Status |
|---|---|---|---|
| T1 | Another app on the phone talks to the recorder on 127.0.0.1:28483 and fetches or deletes recordings | Challenge-response with the token (HMAC both ways); a wrong proof is refused | Tested with the fake recorder and protocol fixtures. **Not verified on a phone** |
| T2 | Another app calls into this module (exported component) | The only declared component, `PairingService`, is `exported="false"` | **Checked** (grep of the manifest; a merged-manifest check needs a finished app build: **Not verified**) |
| T3 | Token or proof leaks through logs | No log line prints either | **Checked** (grep of `Log.*` calls) |
| T4 | A phone number reaches a file name, log, state or the error reporter | The number is never read (D6). File names carry only start time, direction, a joined mark and a plain lead id; an id that is not `[A-Za-z0-9-]` is dropped | Unit test `noPhoneNumberCanReachAFileName`. Whole-app log and reporter scan: **Not verified** |
| T5 | Half-written or duplicate recordings after a kill | `.part` plus atomic rename; recorder copy deleted only after the rename | Unit tests (AC-15) |
| T6 | Extra permissions | Only INTERNET, WRITE_SECURE_SETTINGS (self-granted over ADB), POST_NOTIFICATIONS, FOREGROUND_SERVICE; storage permissions removed | **Checked** in the module manifest |
| T7 | Recorder left able to run commands as the shell user | It runs as the shell user by design (that is how call audio is captured). It listens on loopback only and requires the token | Design risk, accepted by the owner (company-owned phones, USB debugging allowed) |
| T8 | Recorded calls read by someone with the phone | App-private storage only; no share or export in R1. Phone unlocking and device encryption are the company's controls | Open: retention and deletion belong to R2 |

## ADB key protection — decision
**Decision (R1): keep the key as a file in app-private storage, as upstream does. No Keystore wrapping now.**

Why: the key is the pairing, and `libadb-android` needs the raw private key to sign. Wrapping it in the Android Keystore would mean decrypting it into memory on every connect, and a wrap that is lost (backup restore, Keystore reset) silently un-pairs the phone. The file is readable only by the app and root. A rooted phone already defeats the whole design.

Revisit if the owner wants more: an owner decision for R3 (cost estimate in PLAN 1h was ~2 days). `android:allowBackup` for the app should be checked so the key file is not copied by a cloud backup: **Not verified**.

## Not done
Merged-manifest export check, `allowBackup` check, whole-app log scan on a phone, daemon file modes on a real device (`ls -l` over ADB), and T1 against the real daemon.
