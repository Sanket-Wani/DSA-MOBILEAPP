# MOD-DLR Real Calling (Default Dialer) — Analysis

> Status: analysis written 2026-11-28 on the owner's instruction ("make Telecalling the default calling app; Call asks to make it default, then SIM selection, then a real call; working with the backend"). Awaiting owner review. **Nothing is implemented.** Items marked **[V]** were read in this repository; **[K]** is platform knowledge to be confirmed on a device during implementation; **[I]** is inference.

## 1. Where Telecalling is today

| Fact | Source |
|---|---|
| Calls are **simulated**: Dialing… for 1.4 s, then Connected and a timer. No number is dialled | MOD-TC PLAN D1 [V] |
| No backend: leads, logs and dispositions live in a screen-local reducer and reset on restart | MOD-TC ANALYSIS §4 [V] |
| The active call deliberately never holds the raw number (`callState` test "never keeps the raw phone number in the active call") | `__tests__/telecalling/callState.test.ts` [V] |
| Raw numbers exist only on `LeadContact.rawPhone` (seed and uploaded files); the UI shows no number at all since 2026-11-28 | `types.ts`, `seed.ts`, `leadsFile.ts` [V] |
| The app has no login (BT-2 / S1 not started), so the server cannot know which user is calling | status tracker [V] |
| Expo SDK 58, RN 0.88, `expo-dev-client` installed; Expo Go still used for development; `platforms: ['ios','android']` | `package.json`, `app.config.ts` [V] |

## 2. What the owner asked for, restated

1. The Call button should make the app the phone's **default calling (dialer) app**: if it is not yet, Android's own "Make this your default phone app?" prompt appears first.
2. Then a **SIM selection** popup, and the call is placed on the chosen SIM "exactly like the phone's dialer".
3. It must work **with the backend** (leads, call history).

Decision recorded 2026-11-28: owner chose the **full default dialer** over "direct call + SIM picker" after the trade-offs were explained.

## 3. Platform analysis

### 3.1 Android [K]
| Topic | Finding |
|---|---|
| Becoming default dialer | `RoleManager.createRequestRoleIntent(RoleManager.ROLE_DIALER)` (API 29+) shows the system prompt. The app cannot set the role silently. Android 8–9 (API 26–28) use `TelecomManager.ACTION_CHANGE_DEFAULT_DIALER` instead. |
| Requirements to qualify | A launcher activity with intent filters for `android.intent.action.DIAL` (with and without `tel:` data) and `VIEW` on `tel:`; and an **`InCallService`** (permission `BIND_INCALL_SERVICE`, metadata `IN_CALL_SERVICE_UI = true`). Without both, the role is not offered. |
| What default status obliges | The app owns **every** call on the phone: outgoing, **incoming**, missed, hold, call waiting, speaker, mute, DTMF, emergency calls (the system keeps its own emergency UI), Bluetooth routing. If incoming-call UI is missing, the user cannot answer calls. |
| Choosing a SIM | `TelecomManager.getCallCapablePhoneAccounts()` (needs `READ_PHONE_STATE`); each account has a label and SIM slot. The app shows its own picker and places the call with `TelecomManager.placeCall(uri, extras)` and `EXTRA_PHONE_ACCOUNT_HANDLE`. Needs `CALL_PHONE`. |
| Real call state and duration | `InCallService.onCallAdded` + `Call.Callback` give state (dialing, ringing, active, holding, disconnected) and `Call.Details.getConnectTimeMillis()`. This replaces the 1.4 s simulation with real states and a real timer. |
| Incoming-call screen | Needs a high-priority notification with a full-screen intent (`USE_FULL_SCREEN_INTENT`, special access on Android 14+) and a foreground presence while a call is active. |
| Native code | None of this exists in Expo or any approved library. It needs **a local Expo native module in Kotlin** (`modules/dsa-dialer`) exposing the above to TypeScript, and its manifest entries. This **cannot run in Expo Go**; a **development build** (EAS `development` profile or local) is required. |
| Distribution | Google Play restricts dialer apps (must be the default handler; declaration form; review). Internal distribution through EAS (APK) has no such review. Distribution decision A20 is still Deferred. |

### 3.2 iOS [K]
An app **cannot** become the default dialer on iOS and cannot place a call without the system's confirmation. The only option is `tel:`, which makes iOS show its own "Call?" sheet; the SIM choice is the system's (dual-SIM) and duration is not visible to the app. **iOS therefore gets: open the system dialer, no real call state.** (CallKit is for VoIP, not cellular.)

### 3.3 Conflicts with project rules
| Rule | Conflict | Proposed handling |
|---|---|---|
| CLAUDE.md §6: only fixes to MOD-TC are authorised; no new units without the owner | New unit | The owner's request is the instruction; unit and roadmap entry need explicit approval |
| §7: "do not add libraries outside the approved list" | A local native module, plus possibly `expo-contacts`-free design (not needed) | Needs the owner's approval in Gate A. No third-party package is proposed |
| MOD-TC D1 "simulated only" and N-08 "no API" | Reversed for this unit | MOD-TC stays as built until this unit is approved; then its simulation is replaced |
| §6: push notifications are deferred | Incoming-call full-screen intent is a **local** notification, not push (no FCM, no device token) | Allowed; stated explicitly so it is not read as push |
| §8 "never log PII"; reporting scrubs phone keys | Real numbers now cross the JS bridge | Raw number passed to native only at dial time; never stored in JS state, logs or reports |

## 4. Backend analysis (DSA-Web is read-only for this session)

DSA-Web has **no Telecalling table or endpoint** (MOD-TC ANALYSIS §4 [V]). Working with the backend therefore means a **new backend unit in the DSA-Web repository**, which this repository cannot do without the owner opening that session.

Proposed data (for the owner to confirm; **[I]**, not established):

| Entity | Fields |
|---|---|
| `telecall_leads` | id, owner_user_id, name, phone (raw, server-side only), status (pending / completed), created_at, source_file |
| `telecall_calls` | id, lead_id, user_id, started_at, connected_at, ended_at, duration_seconds, disposition, notes, sim_label, outcome (connected / not answered / failed), direction (outgoing / incoming) |

Proposed endpoints: list leads (masked phone only), bulk upload leads, get dial number for one lead (owner only, audited), create call log, list call logs for a lead.

**Hard dependency:** every record is per user, so this needs **authentication (BT-2 + S1)**, which is not started. Without login the server cannot say whose leads these are.

## 5. Risks

| # | Risk | Mitigation |
|---|---|---|
| 1 | The phone's calling breaks if the in-call UI is incomplete | Minimum viable set is incoming, outgoing, mute, speaker, hold, keypad, end, Bluetooth routing; the user can always re-select another dialer in Android settings. Test on at least two devices before release |
| 2 | Android OEM variations (Samsung, Xiaomi, Oppo) restrict background activity and full-screen intents | Device matrix in verification |
| 3 | Emulators have no real telephony/SIM | Real-device verification is mandatory and cannot be done by Claude here |
| 4 | Play Store policy | Internal distribution first (A20) |
| 5 | Privacy: numbers of real borrowers on a company phone | Server returns the number only to the owning user at dial time; masked everywhere else; call logging audited |
| 6 | Scope: this is weeks of work, not a tweak | Split into phases (PLAN §3) with a gate after each |

## 6. Open questions (owner to answer before Gate A)

| # | Question | Default if unanswered |
|---|---|---|
| Q1 | Should the app also handle **incoming** calls (required to be default dialer) and show its own incoming-call screen? | Yes (cannot qualify otherwise) |
| Q2 | Is a **login** acceptable as a prerequisite for server-saved leads and logs (BT-2, S1)? | Yes; phase 1 works without a backend until then |
| Q3 | Who owns leads: each user sees only their own uploaded leads, or a shared team queue? | Each user their own |
| Q4 | Distribution: internal APK only for now? | Internal APK |
| Q5 | iOS: accept "open the system dialer" only? | Yes |
| Q6 | Open a **DSA-Web session** for the Telecalling endpoints when the plan is approved? | Not assumed |
