# Provenance — dsa-recorder

|                 |                                                                      |
| --------------- | -------------------------------------------------------------------- |
| Upstream        | JemRec, https://github.com/jemcik/JemRec                             |
| Upstream commit | `46acb3051bbe06c0ab59679995bef0c0378ada58` (local clone, 2026-11-30) |
| Licence         | Apache-2.0 (kept)                                                    |
| Ported by       | MOD-REC (docs/modules/MOD-REC), R1                                   |

## What is taken and what is not

Taken (so far, step S1 of R1): the **design** of the loopback handshake (protocol version 2) and the reply formats of the kept commands, as fixtures; the dependency versions. Nothing of JemRec's UI, themes, answering machine, messenger/VoIP code, call-log lookup, trash or retention is taken (ANALYSIS 3.2). Source files from `shellserver/` and `app/` arrive in S2 and S3 and are listed here as they land.

## Deviations (S1)

| #   | Deviation                                                                                                           | Why                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Handshake labels `jemrec-daemon` / `jemrec-client` → `dsa-rec-daemon` / `dsa-rec-client`; fixture proofs recomputed | N-04: no JemRec names in shipped code; avoids a recorder of the other app being mistaken for ours                                                                                                      |
| 2   | Loopback port 28472 → **28483**                                                                                     | JemRec and DSA could be installed on one phone                                                                                                                                                         |
| 3   | File prefix `jemrec_rec_` → `dsa_rec_`; jar `dsa-rec-capture.jar`                                                   | D8 naming                                                                                                                                                                                              |
| 4   | Fixture `protocol.txt` keeps only the commands DSA keeps (P Q Z f K F D E L S C)                                    | ANALYSIS 3.1                                                                                                                                                                                           |
| 5   | Daemon is compiled with **JDK 17** (`--release 17`), not JemRec's "JDK 21 exactly"                                  | Owner approval 2026-11-30 (PLAN D13): JDK 21 exists for F-Droid reproducibility, which DSA does not need. Applies from S2                                                                              |
| 6   | libadb-android needs the JitPack repository, declared in the module's `build.gradle`                                | Not on Maven Central. **Confirmed 2026-12-01** by a local Gradle resolve: `libadb-android:3.1.1` and its `spake2-android:2.2.1` (also JitPack) resolve; BouncyCastle 1.81 is raised to 1.87 by our pin |

## Dependency pins (equal to JemRec's at the commit above)

`com.github.MuntashirAkon:libadb-android:3.1.1`, `org.bouncycastle:bcprov-jdk15to18:1.87`, `org.bouncycastle:bcpkix-jdk15to18:1.87`, `org.conscrypt:conscrypt-android:2.9.0`.

## Daemon jar checksums

Each build's SHA-256 is recorded here with the JDK that made it (the bytes depend on it; PLAN D13).

| Date       | Source state                                                                             | JDK                                                          | Bytes  | SHA-256                                                            |
| ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------ | ------------------------------------------------------------------ |
| 2026-12-01 | S2 piece 1b, daemon compiles, tests not yet ported (superseded)                          | javac 25.0.4.1 (Android Studio's), `--release 17`, d8 36.0.0 | 73,697 | `082201175323967b98810e6cb3ce1270004cef7935a5bfaaaa9d869ece4dd769` |
| 2026-12-01 | S2 piece 1b, `Wire` pruned, 242 daemon tests pass                                        | javac 25.0.4.1, `--release 17`, d8 36.0.0                    | 72,124 | `ab2c5e1c4bbc32e5773029e8b87c4a366f2f9e45001632ac69db86289b00ea61` |
| 2026-12-01 | Same sources rebuilt in DSA-MOBILEAPP by `:dsa-recorder:assembleDebug` (identical bytes) | javac 25 (Android Studio jbr), `--release 17`, d8 36.0.0     | 72,124 | `ab2c5e1c4bbc32e5773029e8b87c4a366f2f9e45001632ac69db86289b00ea61` |

Daemon sources and the list of patches: [shellserver/PATCHES.md](shellserver/PATCHES.md).
