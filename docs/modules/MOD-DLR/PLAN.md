# MOD-DLR Real Calling (Default Dialer) — Plan

Draft for Gate A. **No code is written until the owner approves this plan and ACCEPTANCE_CRITERIA.md.**

## 1. Decisions proposed

| # | Decision | Reason |
|---|---|---|
| D1 | **One local Expo module `modules/dsa-dialer` (Kotlin)** exposes: role status/request, SIM list, place call, call events, in-call actions. Autolinked by Expo; no third-party package. | Smallest native surface; DRY (single wrapper); needs owner approval under CLAUDE.md §7 |
| D2 | **Manifest entries live in the module**, not hand-edited in `app.config.ts`: dialer activity filters, `InCallService`, permissions. | One place; merged by the build |
| D3 | **TypeScript wrapper `src/features/telecalling/dialer/`** with the same interface on every platform (`isSupported`, `isDefaultDialer`, `requestDefaultDialer`, `listSims`, `placeCall`, `onCallEvent`, actions). iOS and Expo Go implement it with `tel:` / "unavailable". | Screens stay platform-agnostic |
| D4 | **Call state machine reuses `callState.ts`**: the real events replace `CONNECT` and `TICK` actions; the reducer, chips and logs stay. The raw number is **not** in the reducer; it is looked up by lead id inside the wrapper at dial time. | DRY; keeps the "never keeps the raw phone number" rule and its test |
| D5 | **Existing call screen and dialer card are reused**; only their data source changes. A new `IncomingCallScreen` shares `CallScreen`'s layout components. | DRY, consistent design |
| D6 | **Backend client via the foundation API client** (`src/api/telecalling.ts`, Zod-parsed, TanStack Query). Leads/logs move from the reducer to server state; the reducer keeps only the active call. | Approved architecture |
| D7 | **Server plan first**: backend endpoints are specified in BACKEND_PLAN (to be written with the DSA-Web session) and are a prerequisite of phase 3. | DSA-Web is not modified from here |

## 2. Files (expected)

New: `modules/dsa-dialer/**` (Kotlin module, manifest, `expo-module.config.json`), `src/features/telecalling/dialer/{index,android,fallback,types}.ts`, `components/SimPicker.tsx`, `components/IncomingCallScreen.tsx`, `components/DialerStatusRow.tsx`, `src/api/telecalling.ts`, tests.
Changed: `callState.ts` (real events), `useTelecalling.ts`, `TelecallingScreen.tsx`, `CallScreen.tsx` / `ActiveDialer.tsx` (data source only), `app.config.ts` (dev-client plugin config only if needed), `reporting.ts` (none expected).
Not touched: other modules, design tokens, DSA-Web.

## 3. Phases (one gate after each; none starts without the owner's word)

| Phase | Content | Prerequisites | Backend? |
|---|---|---|---|
| P1 | Native module skeleton + role request + status row + SIM list + SIM picker + **place a real outgoing call** on the chosen SIM, with real states and timer; iOS `tel:` | Owner approval; dev build; a real Android phone | No (leads stay local) |
| P2 | **Full in-call controls** (hold, mute, speaker, route, DTMF) and **incoming calls** (full-screen answer/decline, notification) | P1 verified on a device | No |
| P3 | **Backend**: DSA-Web endpoints, login (BT-2, S1), leads/logs on the server, offline log queue, call-log matching | Owner opens DSA-Web session; BT-2/S1 approved | Yes |
| P4 | Hardening: device matrix, OEM quirks, permissions flows, release build, store/internal distribution | P1–P3 | — |

## 4. Testing and verification plan
- **Automated (Jest):** wrapper contract with a fake native module (role granted/denied, one SIM, two SIMs, permission denied, call states, incoming events), `callState` with real events, SimPicker and IncomingCallScreen rendering, no-raw-number assertion (state, logs, report scrubber), API client with MSW fixtures (P3).
- **Kotlin unit tests** for SIM-list mapping and call-state mapping where logic exists.
- **Manual on real devices (cannot be run by Claude):** default-app prompt, SIM picker on a dual-SIM phone, outgoing call to a test number, answer/decline an incoming call, hold/mute/speaker/Bluetooth, call log entry, behaviour after killing the app, uninstalling DSA with it as default (phone must fall back to the stock dialer), emergency number untouched. Anything not run is reported as **Not verified**.

## 5. What the owner must do or decide
Answer Q1–Q6 in ANALYSIS §6; approve D1 (local native module); provide a dual-SIM Android phone and a test number; later, open the DSA-Web session for P3.
