# MOD-DLR Phase P1 — Test and Verification Report

Gate A approved by the owner on 2026-11-28 ("Approve, use defaults": Q1–Q6 defaults, local native module approved). Only **P1** was built. P2, P3 and P4 have not started.

## 1. What P1 contains

| Area | Files |
|---|---|
| Native Android module (Kotlin) | `modules/dsa-dialer/**`: role request, SIM list, place call, hang up, call events, `InCallService`, notification buttons, manifest (dialer alias, service, permissions) |
| TypeScript dialer layer | `src/features/telecalling/dialer/{types,android,system,simulated,index}.ts` (one `Dialer` interface, three implementations) |
| State | `callState.ts` (new actions `connected`, `callEnded`, `abortCall`, `logDialled`; timer counts from the real connect time), `types.ts` (status `ended`, shared status labels), `useTelecalling.ts` (real call flow) |
| UI | `SimPicker`, `DialerStatusRow`, shared `Banner`; `CallingQueue` shows call notices; call views show CALL ENDED |
| Tests | `__tests__/telecalling/dialer.test.tsx` (33 tests), `__tests__/helpers/fakeDialer.ts`; existing screen tests now inject the simulated dialer |

## 2. Automated results (actually run)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx eslint src __tests__` | exit 0 |
| `npm run format:check` | all files formatted |
| `npx jest` | **42 suites, 705 tests passed** (was 672); no test skipped or deleted; 5 assertions on the old phone column were replaced in the earlier UI change |
| `npx expo-modules-autolinking resolve --platform android` | finds `dsa-dialer` with module `expo.modules.dsadialer.DsaDialerModule` |

## 3. Not verified (and why)

| Item | Reason |
|---|---|
| **The Kotlin code has never been compiled** | No JDK, Gradle or Android SDK on this machine. It was written against the Expo Modules and Android Telecom APIs and may need small fixes on the first build |
| Default-app prompt, SIM picker on a real dual-SIM phone, a real outgoing call, SIM used, real timer, hang up from either side | Needs a development build on a real phone (AC-01…AC-06, AC-09) |
| Incoming-call notification (Answer / Decline / Hang up) | Same; this is a P1 safety net, not the P2 full-screen screen |
| `tel:` links opened from other apps reaching the Expo Router app through the dialer alias | May show an unmatched-route screen; needs a device check |
| iOS system dialer | No iOS device or Xcode here |
| Expo Go | Uses the simulated call (module absent); not re-checked on a phone |
| Backend, login, offline queue | P3, not started |

## 4. Deviations from the plan (for the owner)

1. **Minimal incoming-call handling was pulled into P1.** Once DSA is the default phone app it receives incoming calls; without any answer button the phone would be unusable. P1 therefore includes a notification with Answer / Decline / Hang up (system CallStyle on Android 12+). The full-screen screen remains P2. The notification says "Incoming call" and never shows a number.
2. **Expo Go keeps the old simulation** instead of showing "unavailable" (AC-12 said unavailable). This keeps development in Expo Go working; a real build never takes this path on Android.
3. **iOS** logs a "Dialled" entry with 0:00 when the system dialer is opened (R-12), since the app cannot know the outcome.
4. **SIM slot numbers** are the order Android lists the SIM accounts, not a hardware slot read.
5. Record is not offered by the real call path (R-05); the Record toggle still exists as a visual toggle from MOD-TC and does nothing. Speaker, Mute, Keypad and Hold are **not wired to the real call yet** (P2).

## 5. How to try it (owner)
Build a development client: `npx expo run:android` (needs Android Studio / JDK) or an EAS `development` build, install on a dual-SIM Android phone, open Telecalling, tap Call on a lead whose number is a number you can safely dial, accept "Set as default", allow phone access, pick a SIM. Report anything that fails; native compile errors are the most likely first issue.
