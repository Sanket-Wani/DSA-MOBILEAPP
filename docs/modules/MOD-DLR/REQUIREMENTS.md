# MOD-DLR Real Calling (Default Dialer) — Requirements

Draft for owner approval. Traces to the owner's request of 2026-11-28 and ANALYSIS.md. "Android" means API 26+ unless stated.

## Functional

| ID | Requirement |
|---|---|
| R-01 | Pressing **Call** on a lead, when the app is **not** the default dialer, shows the Android system prompt to make DSA the default phone app. Declining leaves the app usable and shows a plain message ("Calling needs DSA as your phone app"); no call is placed. |
| R-02 | When the app **is** the default dialer, Call shows a **SIM selection** popup listing the phone's SIMs by label and slot. A single-SIM phone skips the popup. The last choice may be offered as the default (see Q in PLAN). |
| R-03 | After a SIM is chosen the call is placed **on that SIM** through the phone's telephony stack, so carrier, call log and billing behave like any normal call. |
| R-04 | The in-call screen shows the **real** state (Dialing, Ringing, Connected, On hold, Ended) and a **real** timer from the call's connect time. The 1.4 s simulation is removed. |
| R-05 | In-call controls act for real: Mute, Speaker, Keypad (DTMF), Hold, **End Call**, and audio route (earpiece / speaker / Bluetooth). Record is **not** provided (legal and platform restrictions; owner to decide separately). |
| R-06 | **Incoming calls** ring with a full-screen answer/decline screen (or heads-up notification when the phone is in use), and can be answered, declined or declined with silence. Required to qualify as the default dialer. |
| R-07 | On call end, the existing outcome chips and notes are saved with a log: start time, connected time, duration, outcome (connected / not answered / failed), SIM label, direction. |
| R-08 | The phone number is **never displayed** in any Telecalling screen, in-call screen included. The in-call screen shows the lead's name; for a number with no lead it shows "Unknown number" (see Q-R1). |
| R-09 | The raw number is passed to the native layer **only at the moment of dialling** and is never kept in screen state, logs, error reports or the query cache. |
| R-10 | Leads, call logs and dispositions are **saved on and loaded from the backend** per user, through the endpoints defined in the approved backend plan. Offline: the queue can be read from cache; calls made offline are queued locally and synced (writes of logs only). |
| R-11 | A **default-dialer status row** (More or Telecalling header) shows whether DSA is the default phone app and offers to change it back (opens Android's default-app settings). |
| R-12 | **iOS:** Call opens the system dialer with the number (`tel:`); the system's own confirmation and SIM choice apply; a log is created with outcome "dialled" and no duration. |
| R-13 | Missed and dialled calls handled by DSA appear in the lead's history when the number matches a lead (matching done server-side or on the phone against the lead list, never by displaying the number). |

## Non-functional

| ID | Requirement |
|---|---|
| N-01 | New native code lives in one local Expo module (`modules/dsa-dialer`) behind one TypeScript wrapper (`src/features/telecalling/dialer/`); screens never call native APIs directly. |
| N-02 | Runs in a **development build**; Expo Go continues to run every other module, with the dialer wrapper reporting "unavailable" so the app does not crash. |
| N-03 | Permissions requested at the moment of use with a short explanation: `CALL_PHONE`, `READ_PHONE_STATE`, `POST_NOTIFICATIONS` (Android 13+), full-screen-intent access (Android 14+). Denials degrade gracefully. |
| N-04 | Emergency calls are never intercepted or blocked. |
| N-05 | No push notification infrastructure (FCM/APNs/device tokens) is added; the incoming-call notification is local. |
| N-06 | No raw phone numbers in logs, crash/error reports (`reporting.ts` already scrubs phone keys), fixtures or screenshots; staging data only. |
| N-07 | Thin client: call outcome and duration come from the phone's call object; the server stores what it is sent and returns masked numbers. |
| N-08 | All new UI keeps the card design and the 44/48 pt touch targets of the current Telecalling screen. |
| N-09 | Real-device verification on at least one Samsung and one non-Samsung Android phone, one single-SIM and one dual-SIM, is required before the unit can be marked Completed. |

## Out of scope
Call recording, voicemail, conference calls, contacts-app features, SMS, VoIP, WhatsApp calling, Play Store release, iOS default-dialer behaviour (impossible), push notifications.
