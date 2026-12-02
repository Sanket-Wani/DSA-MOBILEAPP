# DSA-Mobile — Implementation Status

> **This file is the single source of truth for project progress.** Claude updates it at every status transition and reads it at the start of every session. Only the owner can move a unit to **Approved**.
> **Statuses:** Not Started · Analysis · Planning · Awaiting Approval · Implementation · Testing · Verification · Blocked · Completed · Approved (definitions in [MODULE_DEVELOPMENT_PROCESS.md §7](../development/MODULE_DEVELOPMENT_PROCESS.md)).
> **Last updated:** 2026-12-01

## 1. Summary

| Field | Value |
|---|---|
| Current phase | **MOD-TC Telecalling** (first feature module). The Mobile Foundation (F1–F3) is Completed and awaiting the owner's approval |
| Phase status | **Verification** (implemented and automatically tested; waiting for the owner's on-device check) |
| Current module | **MOD-IN Invoices and MOD-AC Accounts** (after MOD-FL) |
| Active unit count | 1 |
| Blockers | None. Items needing a device are listed in the module's [VERIFICATION_REPORT](../modules/MOD-TC/VERIFICATION_REPORT.md) |
| Testing status | **Passed**: `npm run check` exit 0 (20 suites, 321 tests, 156 new), Android + iOS bundles, `expo-doctor` 20/20, `npm audit --audit-level=high` 0 high/critical, dev server serves the module (HTTP 200) |
| Verification status | **Partial**: foundation verified on a phone; Telecalling **not yet verified on a device** (no emulator/Xcode here). Real `.xlsx` reading verified in Node only |
| Approval status | Foundation: awaiting owner approval. MOD-TC: awaiting owner verification and approval. No unit Approved |
| **Next approved action** | **None.** The owner runs `npm run start:go`, opens the **Telecalling** tab, goes through the checklist in the VERIFICATION_REPORT, reports problems, and approves or asks for changes. Nothing else starts automatically |

## 2. Repository state

| Item | State |
|---|---|
| Expo project | **Created** (Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 strict) |
| Application code | Foundation (shell, design system, API client, stores, secure storage, config, error/loading handling) + **Telecalling module** (`src/features/telecalling`). No login, no other business module |
| Tests | 321 passing in 20 suites (`npm run check`) |
| Reference audit (`docs/reference/mobile-migration-audit/`) | Present, unmodified |
| DSA-Web repository | Read only (`tokens.css` read to port the tokens); **not modified** |
| Git | Nothing committed (no commit requested) |

## 3. Unit tracker

Order is the dependency order in the roadmap. "Prereq met?" reflects whether the unit's prerequisites are currently satisfied; it does not authorise a start.

| # | Unit | Category | Status | Testing | Verification | Approval | Prereq met? | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F1 Mobile project foundation | Foundation | Completed | Passed | Partial | Awaiting owner review | — | Owner-authorised single phase |
| 2 | F2 Design system & navigation | Foundation | Completed | Passed | Partial | Awaiting owner review | — | Tokens 1:1 with web (76 tokens verified) |
| 3 | F3 Foundation infrastructure | Foundation | Completed | Passed | Partial | Awaiting owner review | — | API client, state, storage, errors, tooling |
| 4 | MOD-TC Telecalling | Feature | Verification | Passed (321 tests) | Not verified on device | Awaiting owner verification and approval | Foundation completed | Implemented as the web screen; no API; see module docs |
| 4a | MOD-FL File Logged-in (Dashboard / Home tab) | Feature | Verification | Passed (387 tests in total) | Not verified on device or against a live backend | Awaiting owner verification and approval | Foundation completed | Built from the owner's 5 reference screenshots; writes via the web's own endpoints; note data session-only; see module docs |
| 4b | MOD-IN Invoices (Create / View) | Feature | Verification | Passed (469+ tests in total) | Not verified on device or against live data | Awaiting owner verification and approval | Foundation completed | New Invoice tab; server-side numbering and GST; PDF via share sheet; Remarks page not built; see module docs |
| 4c | MOD-AC Accounts (Dashboard card) | Feature | Verification | Passed | Not verified on device or against live data | Awaiting owner verification and approval | Foundation completed | Status computed client-side as in the web (conflicts with the thin-client rule; owner to confirm); row expansion not built |
| 4e | MOD-GST GST report (More tab) | Feature | Verification | Passed (481 tests in total) | Not verified on device or with real data | Awaiting owner verification and approval | Foundation completed | First of the remaining modules; CSV export instead of .xlsx; see module docs |
| 4f | MOD-TDS TDS report (More tab) | Feature | Verification | Passed (486 tests in total) | Not verified on device or with real data | Awaiting owner verification and approval | Foundation completed | Config of the shared monthly report; CSV export; see module docs |
| 4g | MOD-PNL Profit & Loss (More tab) | Feature | Verification | Passed (504 tests in total) | Not verified on device or with real data | Awaiting owner verification and approval | Foundation completed | Subtotals computed client-side as in the web (conflicts with the thin-client rule; owner to confirm); CSV export; ledger mapping writes; see module docs |
| 4h | MOD-CMP Compliance (More tab) | Feature | Verification | Passed (641 tests in total) | Not verified on device or with real files | Awaiting owner verification and approval | Foundation completed | File upload added (picker, multipart, no new library); Verify and Delete shown to all until login exists; see module docs |
| 4i | MOD-BNK Banking (More tab) | Feature | Verification | Passed (641 tests in total) | Not verified on device, with a real statement PDF or real data | Awaiting owner verification and approval | Foundation completed | Transaction totals summed client-side as in the web (flagged); statement parsing is server-side; writes to the live server; see module docs |
| 4j | MOD-RMK Invoice Remarks and Sub-commission (View Invoices, Accounts row) | Feature | Verification | Passed (641 tests in total) | Not verified on device or with real data | Awaiting owner verification and approval | Foundation completed | Receivable allocation and commission computed client-side as in the web (conflicts with the thin-client rule; owner to confirm); opening an invoice writes payment rows as the web does; see module docs |
| 4k | MOD-ADM Users and Settings (More tab) | Feature | Verification | Passed (672 tests in total) | Not verified on device or with real data | Awaiting owner verification and approval | Foundation completed | Built on the owner's word, reversing 'wait for login'; no role check (no login); writes are real; see module docs |
| 4m | MOD-SW Module switches (Settings > Modules) | Feature | Verification | Passed (751 tests in total) | Not verified on a device (switches, tab changes, redirect, Android back button, start-up with Home off, default-phone-app guard) | Gate A approved 2026-11-29 (plan defaults); awaiting owner verification and approval | Foundation completed | Choice kept per device, not cleared on sign-out; see [PLAN](../modules/MOD-SW/PLAN.md) |
| 4l | MOD-DLR Real Calling (default dialer, SIM picker, backend) | Feature | **P1 in Verification**; P2-P4 not started | P1 passed (705 tests) | **Not verified**: Kotlin never compiled (no JDK/Android SDK here), nothing run on a phone | Gate A approved 2026-11-28 (defaults, local native module); P1 awaiting owner device check | Foundation completed; P3 needs BT-2/S1 and a DSA-Web session | Real outgoing calls on Android with default-app prompt and SIM picker; iOS opens the system dialer; see [VERIFICATION_REPORT](../modules/MOD-DLR/VERIFICATION_REPORT.md) |
| 4n | MOD-REC Both-sides call recording (JemRec port; R1 S1, S2, S4/M1 only) | Feature | **Implementation** (R1 partly; R1 rest, R2, R3 not started) | Automated tests in this repo: see change log 2026-12-01; Kotlin and daemon tests re-run here per the same entry | **Not verified on a phone**: M1 runbook written, not run; no real call recorded | Gate A approved by the owner 2026-11-30 in the DSA-App copy, carried over by the owner's instruction (2026-12-01) to build here; R0 skipped by the owner (recording is tested inside DSA, no separate JemRec test); R1 work plan approved; JDK 17 for the daemon jar approved (PLAN D13). Not Approved | Foundation completed; MOD-DLR P1 | Only UI: hidden route `dsa://recorder-setup` (no tab, button or menu; existing screens unchanged); see [PLAN](../modules/MOD-REC/PLAN.md), [R1_WORK_PLAN](../modules/MOD-REC/R1_WORK_PLAN.md), [M1_RUNBOOK](../modules/MOD-REC/M1_RUNBOOK.md) |
| — | P0 Decisions & environments | Foundation | Not a gate | — | — | — | — | Remaining items Deferred (§6) |
| — | BT-1 Config, test DB, staging | Backend | Not Started | — | — | Not approved | When live-API work needs it | DSA-Web repo / infra |
| — | BT-2 Auth + credentials + web login | Backend | Not Started | — | — | Not approved | BT-1; A9 approved | DSA-Web repo |
| — | S1 Authentication (login, minimal sign-out) | Shared infra | Not Started | — | — | Not approved | Foundation; BT-2 on staging | |
| — | S2 Endpoint modules, schemas, fixtures, contract tests | Shared infra | Not Started | — | — | Not approved | S1 | |
| — | BT-3 Invoice pagination/search | Backend | Not Started | — | — | Not approved | BT-1 | Gates MOD-03 only |
| — | MOD-01 Files (read) | Feature | Not Started | — | — | Not approved | MOD-TC, S2 | |
| — | MOD-02 Home | Feature | Not Started | — | — | Not approved | MOD-01 | |
| — | MOD-03 Invoices — list & detail | Feature | Not Started | — | — | Not approved | MOD-02, BT-3 | |
| — | MOD-04 Invoice PDF | Feature | Not Started | — | — | Not approved | MOD-03 | |
| — | MOD-05 Invoice receipts (read) | Feature | Not Started | — | — | Not approved | MOD-03 | |
| — | MOD-06 About / app info | Feature | Not Started | — | — | Not approved | S1 | Sign-out control comes from S1 |
| — | INT-1 MVP integration | Integration | Not Started | — | — | Not approved | All modules | |
| — | T1 Hardening, security, QA | Testing | Not Started | — | — | Not approved | INT-1 | |
| — | R1 MVP internal release | Release | Not Started | — | — | Not approved | T1; BT-1…3 in production | |
| — | X-01 … X-10 Post-MVP | Post-MVP | Not scheduled | — | — | — | — | Push (X-10) per A16 after the pilot |

## 4. Completed modules
Foundation (F1, F2, F3): **Completed**, awaiting owner approval. MOD-TC: implemented, in Verification. Approved: none.

## 5. Pending modules
After MOD-TC is approved: the units in §3 in dependency order, each started on the owner's instruction.

## 6. Decisions and blockers

### Decided / approved (owner, 2026-11-26)
| ID | Decision |
|---|---|
| A9 / D-01 | Opaque access + refresh tokens, server-side sessions, hashed token storage, `crypto.scrypt`, login rate limiting, revocation, SecureStore. Lifetimes, rotation and device management finalised in BT-2 planning |
| A16 | Push notifications deferred for the MVP; no push infrastructure, FCM/APNs, device tokens or push credentials. Reconsider after the pilot |
| MOD-TC | Telecalling is the first feature module after the foundation |
| Repo | DSA-Mobile |
| Foundation | Executed as one phase without intermediate approval pauses; P0/BT-1 not prerequisites |

### Deferred — do not block development (full table with defaults: [roadmap §7.2](../roadmap/IMPLEMENTATION_ROADMAP.md))
| ID | Item | Resolve by |
|---|---|---|
| A20 | Distribution mode (internal first is the audit recommendation) | Before R1 |
| A22 | Public HTTPS exposure of production API | BT-1 planning (principle); R1 (timing) |
| D-02, D-10 | Team vs Superadmin scope; web login with API auth | BT-2 planning |
| BT-3 | Position and filter scope (firm/month vs search only) | BT-3 planning |
| Q-T1b | Whether Telecalling is subject to the read-only rule | MOD-TC planning |
| MVP | Read-only first release for M1–M10 | Before MOD-01 planning |
| A18 | Error-reporting vendor (foundation has a vendor-neutral abstraction) | T1 / before R1 |
| A23 | Screenshot protection | T1 |
| Dark mode | In/out of MVP (foundation is light only) | Post-MVP |
| TDS rule | 2/10 vs 194H | Before accounts/dashboard work |
| P0 checklist | Apple/Google/Expo accounts, staging, production topology, repo privacy, CI host, bundle identifiers | Before the first EAS/device build and before BT-1 |

### Open items from the foundation (not blockers)
| Item | Detail |
|---|---|
| Not verified | App launch on iOS or an Android emulator or a development build (Android + Expo Go on a phone **is** verified by the owner's screenshots); large-text and screen-reader review; EAS development build; CI workflow run (no Android SDK/Xcode, no Expo account, no repository host on this machine) |
| `npm audit` | 3 moderate advisories (`minimatch` via Expo's `@expo/fingerprint`, build tooling). The only offered fix downgrades Expo to SDK 52, so it was not applied. CI audit gate is `--audit-level=high` |
| Placeholders | Bundle identifiers `com.example.dsamobile*` are provisional; staging/production API URLs are not configured |

## 7. Approval log

| Date | Unit | Gate | Decision | Notes |
|---|---|---|---|---|
| 2026-11-30 | MOD-REC | Gate A (plan and acceptance criteria) | Approved by the owner in the DSA-App backup copy | Carried over to DSA-MOBILEAPP by the owner's instruction on 2026-12-01; R0 skipped by the owner; R1 work plan approved; JDK 17 for the daemon jar approved (PLAN D13). Gate B not reached |
| 2026-11-26 | Foundation | Plan authorisation | Owner directed the foundation to proceed in one phase | No Gate A document set; single completion report |

## 8. Change log

| Date | Change |
|---|---|
| 2026-11-27 | **MOD-PNL Profit & Loss built** (owner: TDS looks right, do P&L): `src/api/pnl.ts`, `src/features/pnl`, shared `Pills`; logic compared with the web's code on 1,206 random cases (0 differences); statement subtotals computed in the client as in the web (flagged); CSV export; ledger-mapping writes; 504 tests pass; not verified on a device |
| 2026-11-27 | **MOD-CMP Compliance, MOD-BNK Banking and MOD-RMK Invoice Remarks + Sub-commission built together** (owner: do all remaining modules without per-module approval): file upload added to the app (`src/lib/upload.ts`, `downloadAndShareFile`); `src/api/{compliance,banking,ledger,remarks}.ts`; commission and receivable logic compared with the web's code on 5,000 random cases (0 differences); Users and Settings not built (wait for login, owner decision); `npm run check` passes (40 suites, 641 tests), Android and iOS bundles export; nothing verified on a device or against a real statement |
| 2026-12-01 | **MOD-REC copied from the DSA-App backup into DSA-MOBILEAPP** on the owner's instruction (built there by mistake): `modules/dsa-recorder` (Kotlin module, `shellserver` Java daemon and tests), `src/features/telecalling/recording`, `RecorderSetupCard`, tests, `docs/modules/MOD-REC/`. Existing UI untouched: the setup card is on a new hidden route `src/app/recorder-setup.tsx` (deep link `dsa://recorder-setup`), `TelecallingScreen` not edited. Current state: S1 done; S2 piece 1b (daemon) and the app side ported with tests; M1 written, not run on a phone; everything is being re-verified in this repo; nothing Approved |
| 2026-11-29 | **MOD-FL summary cards and no filters** (owner request): a record shows only the reference summary and opens its details in place when tapped; search, Firm and Bank filters removed; Kalam font files added (unused yet); notepad rebuild to match the live web is analysed and waiting for the owner's go-ahead (see MOD-FL PLAN); 767 tests pass; not verified on a device |
| 2026-11-29 | **MOD-FL file journey, icon Edit, stacked edit form** (owner request): the Log in / Disbursement buttons are replaced by the web's Login - Sanction - Disbursement journey (nodes, lines, dots, pulse; Sanction and Disbursement unlock in order); Edit is a small icon at the card's top right; Edit and New File Entry forms are stacked and sit in place in the card; see MOD-FL PLAN; `npm run check` run; not verified on a device |
| 2026-11-29 | **MOD-FL lead tabs and card layout** (owner request with a reference mock-up): welcome header, In-Process / Completed / Lost folder tabs with Lost chips, compact lead cards; tab chosen by server status, filtered by the server; existing toolbar, form, notes and buttons unchanged; the owner's disbursed-amount rule is not used (see MOD-FL PLAN); `npm run check` passes (45 suites, 767 tests); not verified on a device |
| 2026-11-29 | **MOD-SW Module switches built** (Gate A approved by the owner with the plan's defaults): Settings > Modules switches the tabs, Home cards and More modules on or off on this phone; one registry, one store, one gate on every route; Telecalling off is refused while DSA is the default phone app; the module's cached data is dropped; a module switched off and on starts fresh (screens are keyed by a switch-off count, found by a test: inactive tabs are frozen); `npm run check` passes (44 suites, 751 tests), Android and iOS bundles export; not verified on a device |
| 2026-11-27 | **MOD-ADM Users and Settings built** (owner: build the remaining settings and users): `src/api/{settings,users}.ts`, `src/features/{settings,users}`, shared `ConfirmSheet` and `SuggestField`; no role check until login exists; `app.config.ts` lists the `expo-sharing` plugin (needed after `expo install --fix`); all web sidebar modules are now in the app |
| 2026-11-27 | **MOD-TDS TDS report built** (owner: GST looks right, do TDS): a config on the shared monthly-report screen, `getTdsReport` sharing one report request with GST, More-tab entry; 486 tests pass; not verified on a device |
| 2026-11-27 | **MOD-GST GST report built** (first remaining module) under the new **More** tab (tabs: Home, Telecalling, Invoices, More). New: `src/api/reports.ts`, `src/features/{reports,more}`, `src/lib/shareFile.ts` (also used by Telecalling), `docs/modules/MOD-GST/`. Export is CSV (no approved .xlsx library). 481 tests pass; not verified on a device |
| 2026-11-27 | **Remaining modules inventoried** (`docs/roadmap/REMAINING_MODULES_PROPOSAL.md`): GST, TDS, P&L, Banking, Compliance, Settings, Users, Invoice Remarks/Sub-commission. Owner decisions: file upload added to the roadmap; Users and Settings wait for login; one module at a time starting with GST report; keep the live server. Not changed: the main roadmap and sequence |
| 2026-11-27 | **MOD-IN Invoices and MOD-AC Accounts built** on the owner's instruction from web screenshots. Docs in `docs/modules/MOD-IN/` and `MOD-AC/`. New: `src/api/{invoices,taxRates,accounts}.ts`, `src/features/{invoices,accounts,dashboard}`, shared `src/design/compact` (Pagination, AlertBar, SelectField, TextField, SearchBox, Segments, ScrollTable, DateField moved or added; File Logged-in now uses them), `src/lib/{numberToWords,pdf,dateInput}.ts`, firm logos copied from DSA-Web into `assets/`. Tabs now Home (Dashboard: File Logged-in / Accounts) · Telecalling · Invoices. Number-to-words and receivables status checked against the web functions on thousands of random inputs (0 differences). Not verified on device or against live data; the app creates real invoices when pointed at the live server |
| 2026-11-26 | **MOD-FL File Logged-in (Dashboard) implemented and tested** on the owner's instruction, from five reference screenshots. Analysis, requirements, plan and acceptance criteria in `docs/modules/MOD-FL/`. New: `src/api/files.ts`, `src/api/masterData.ts`, `src/features/fileLoggedIn/`. Home tab now hosts the screen (tabs unchanged: Home · Telecalling). Decisions D1–D8 in PLAN.md (journey timeline not built; note data session-only as in the web; Disbursement button disabled, no pad; Accounts card not built). Test tooling: `__tests__/helpers/` ignored by Jest. 387 tests pass. Not verified on device or against a live DSA-Web backend |
| 2026-11-26 | **Navigation changed by the owner after reviewing the first build:** bottom tabs are now **Home · Telecalling** (Telecalling replaces Files; Invoices, More and the component gallery removed for now). Routes `/files`, `/invoices`, `/more`, `/gallery` deleted; Telecalling moved into `(tabs)`. Tests updated (navigation) and green |
| 2026-11-26 | **Telecalling full-screen call view** added on the owner's request (design image): pressing Call opens a gradient call screen; back/Android back minimise it, the card reopens it, history sheet, keypad panel. 13 new tests; 321 pass; bundles and dev server verified; not yet seen on the phone |
| 2026-11-26 | **MOD-TC Telecalling implemented and tested** (owner instruction to start, matching the web reference UI). Analysis, requirements, plan, acceptance criteria, test, verification, regression and completion documents in `docs/modules/MOD-TC/`. No API (the web screen has none). New dependencies `expo-file-system`, `expo-sharing`, `read-excel-file` (the web's `xlsx` has unfixed high-severity advisories, so `.xls` is not supported). 305 tests pass. Awaiting the owner's on-device verification and approval |
| 2026-11-26 | **Device verification (owner screenshots):** after the three startup fixes the app runs correctly on a physical Android phone in Expo Go. It opens on Home; the four tabs, the More → Component gallery route and every base component state render correctly. Foundation still awaiting the owner's approval; Telecalling not started |
| 2026-11-26 | **Third defect fixed:** the app now runs in Expo Go (owner screenshot) but opened on the Sign in placeholder, because Expo Go's path-less URL made the router pick `(auth)` (sorts first). Fix: `unstable_settings.anchor = '(tabs)'` in the root layout, plus a regression test over four start URLs (reproduced before the fix). 165 tests pass. Corrected screen on the phone awaiting the owner's confirmation |
| 2026-11-26 | **Second startup defect explained and fixed:** Expo Go showed "Can't open this project" for `exp+dsa-mobile://…`. Root cause: the dev server defaults to development-build mode (`expo-dev-client` is installed) and prints a QR only a development build can open. Fix: `npm run start:go` / `start:dev-client` scripts and README guidance. Manifest and Android bundle verified (200). Rendering on a phone still Not verified; awaiting the owner's confirmation |
| 2026-11-26 | **Startup defect fixed:** `expo start` served a web target and failed (`react-native-web` missing). Root cause: `platforms` unset, so Expo defaulted to include web. Fix: `platforms: ['ios','android']`; regression test; docs. Android/iOS bundles verified via the dev server (200). Real device launch still Not verified. Foundation remains awaiting owner review; Telecalling not started |
| 2026-11-26 | **Mobile Foundation (F1–F3) implemented and verified** (typecheck, lint, format, 160 tests, expo-doctor, Android/iOS bundle export). Completion report: `docs/modules/FND/COMPLETION_REPORT.md`. Work stopped for owner review |
| 2026-11-26 | Owner finalised decisions (A9, A16 deferred, Telecalling first, repo identity); remaining items recorded as Deferred with resolution phases; roadmap, sequence, CLAUDE.md, process doc and tracker updated; foundation authorised |
| 2026-11-26 | `docs/roadmap/DECISION_REVIEW.md` added (now historical) |
| 2026-11-26 | Documentation set created (roadmap, sequence, development process, testing, definition of done, status tracker, CLAUDE.md) |
| 2026-12-01 | **MOD-REC R1 piece 1f (collector) written**, on the owner's "keep working" word: `OpusHead`, `OpusOggWriter` ported; new `RecordingNames`, `CallLinks` (link rule D4), `RecordingCollector` (`.part` + atomic rename, D7), `Collecting` glue; native functions `noteCall`, `collectRecordings`; TS `Recorder` gained `noteCall` and `collectRecordings`. Not ported: `PacketClock`, `OggPages` (they cut a call from tracking; D6 records whole calls). **Tests run here:** Gradle `:dsa-recorder:testDebugUnitTest` 19 suites, 135 tests, 0 failures (17 new); Jest 40 suites, 664 tests; `tsc` clean. **Not verified:** `OpusOggWriter`/MediaMuxer, the real daemon fetch and a played file (need a phone, milestone M2). The Telecalling hook (calling `noteCall` before dial) is **not wired**: it edits `TelecallingScreen`, which the owner's rule forbids. Nothing committed. |
| 2026-12-01 | **Full debug APK now builds locally** (`:app:assembleDebug`, BUILD SUCCESSFUL in 35 min, 294 MB `app-debug.apk`, original folder). The earlier long-path failure of the native builds (object paths over 260 characters) was fixed by installing CMake 3.31.6 (ninja 1.12.1, long-path aware) into the Android SDK and setting `cmake.dir` in the gitignored `android/local.properties`. No repo source changed. Installed on a phone: **Not verified**. |
