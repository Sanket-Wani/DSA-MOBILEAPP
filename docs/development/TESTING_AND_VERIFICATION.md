# DSA-Mobile — Testing and Verification Standards

> **Status:** Authoritative. Applies to every unit. Tooling follows audit decision A19 (Jest, jest-expo, React Native Testing Library, MSW with recorded fixtures, contract suite against staging/test backend, Maestro E2E smoke, dependency and secret scanning in CI). Tools become available as they are introduced by F1/F2/S2; this document defines *what must be tested*, not that every tool exists from day one.
> **Last updated:** 2026-11-26

## 1. Automated testing vs manual verification

| | **Automated testing** | **Manual verification** |
|---|---|---|
| What | Code that runs without a person: typecheck, lint, unit, component, hook, contract, integration, E2E | A person (Claude or the owner) operating the app on a device/emulator against staging and comparing with the web app |
| Proves | Logic, contracts, regressions, repeatable behaviour | Real device behaviour, visual layout, platform quirks, parity with web, UX states |
| When | During implementation, before every completion report, in CI | After automated tests pass, per acceptance criteria |
| Evidence | Executed command, output summary, counts, CI link | Checklist with pass/fail, screenshots/recordings, comparison tables, device/OS/build/API environment |
| Cannot replace | Visual checks, real-device behaviour, web parity | Repeatable regression coverage |

**Both are mandatory.** A module is never complete on automated tests alone, nor on manual checks alone.

## 2. Ground rules

1. **Tests must actually be run.** Writing a test is not testing. Reports contain executed commands and real results. A passing claim without executed evidence is invalid.
2. **Never report what was not done.** If something could not be executed (no device, staging down), record **Not verified** and the reason.
3. **Test data is demo data only.** Never production data or credentials. Fixtures are recorded from staging with seeded demo data.
4. **No test may weaken a security control** (e.g. disabling the cleartext rule) outside test code.
5. **Parity checks use the web app on the same staging data** with identical filters/inputs.
6. **A failing test is fixed or explained; never deleted or skipped to pass.**
7. Tests must not call production APIs.
8. For a read-only module, write-path items below are recorded **N/A (read-only scope)** — with a test confirming no write control exists — never silently omitted.

## 3. Standard checks for every unit (the "baseline gate")

| Check | Type | Requirement |
|---|---|---|
| TypeScript typecheck (`strict`) | Automated | Zero errors |
| Lint and format | Automated | Zero errors |
| Unit/component/hook tests | Automated | All pass; new code covered by tests |
| Full-suite run | Automated | All earlier modules' tests still pass |
| Secret scan | Automated | No secrets in repo or bundle config |
| Dependency scan | Automated | No new Critical/High advisories unaddressed |
| Dev server starts and serves the Android and iOS bundles | Automated/manual | `npx expo start`, then request each platform bundle (HTTP 200); the startup output shows no web target. `expo export` alone is **not** enough: it does not exercise the dev server (lesson from the foundation startup defect) |
| Launch on iOS and Android | Manual | App starts and the module is reachable |

(Exact commands are defined in F1 and recorded in the README. Until F1, this section describes the standard; no commands exist yet.)

## 4. Standards by area

For each area: what must be covered, how (A = automated, M = manual), and the evidence. Each module's `ACCEPTANCE_CRITERIA.md` must state which items apply and map each to a test or verification.

### 4.1 Functional behaviour
- **A:** Component/hook tests for every user-visible behaviour in the approved requirements (list rendering, search, filter combinations, detail display, formatting such as `en-IN` rupees and dates).
- **A:** Display shows server values unchanged; tests assert **no client-side money computation** (e.g. totals displayed equal fixture values).
- **M:** Walk each acceptance criterion on device; compare against the web app for parity criteria.
- **Evidence:** Criterion-by-criterion results.

### 4.2 API integration
- **A:** Zod schema tests for every endpoint response using recorded fixtures; envelope normalisation tests (`{files,pagination}`, `{file}`, `{invoices}`, `{invoice}`, `{credits…}`).
- **A:** **Contract tests** against the seeded staging/test backend: schema drift fails the build.
- **A:** MSW tests for request construction (parameters, headers, `Authorization`, timeouts).
- **M:** Exercise the live staging API from the app; confirm requests/responses with network inspection; compare with web.
- **Evidence:** Endpoint table with status, environment, date, result. Production is never used.

### 4.3 Authentication
- **A:** Token lifecycle: login success/failure, access-token expiry → exactly one refresh → retry; refresh failure → clear + login; concurrent 401s trigger a single refresh; logout calls server and wipes state.
- **A:** Tokens stored only via SecureStore; not present in AsyncStorage, logs or query cache.
- **M:** Wrong password; expired session; server-side revocation; logout wipe verified by inspecting device storage and cache directory; app restart with stored session.
- **Evidence:** Test output; storage inspection notes.

### 4.4 Authorization
- **A:** Role from `GET /api/auth/me` drives visibility; 403 responses hide/disable the action and show a clear message; no UI trusts a client-side role claim.
- **M:** Sign in as a Superadmin and a Team user (demo accounts on staging); confirm visibility matches server rules.
- **N/A rule:** If the module has no role-dependent behaviour, record it as N/A with reason.

### 4.5 Validation
- **A:** Form validation (RHF + Zod): required fields, formats, boundary values (login, filters). Response validation: unexpected shapes produce `AppError`, not crashes.
- **A:** Server validation messages (`{error}` / `{errors}`) are displayed, not replaced; 409/422 bodies preserved where applicable.
- **M:** Enter invalid/edge input on device; long names, special characters, Indian-format large numbers.

### 4.6 Error handling
- **A:** `AppError` mapping per status class: 401 (refresh → login), 403, 404, 409/422 (server message), 5xx (**generic message; raw server text never displayed**), network, timeout, malformed response.
- **A:** Error boundaries: a render error shows a recoverable screen, not a blank screen.
- **M:** Provoke errors on staging (invalid ID, stopped server where possible) and confirm user-visible behaviour and recovery (retry).
- **Evidence:** Table of error condition → observed behaviour.

### 4.7 Loading states
- **A:** Initial load, refetch, pagination (next page), pull-to-refresh each show the specified indicator (skeleton/spinner); no layout jump or double submit.
- **M:** Observe under throttled network on device.

### 4.8 Empty states
- **A:** Empty list, empty search/filter result, record with no related data (e.g. invoice with no receipts) each render a defined empty component with guidance.
- **M:** Confirm wording and layout on device.

### 4.9 Network failures
- **A:** Offline at launch, offline mid-session, timeout (15 s default; 30 s PDF; 60 s upload), slow response, dropped connection during pagination; offline banner appears/disappears; read-cache shows "last updated"; no writes queued offline (A17).
- **M:** Airplane mode and flaky network on device; recovery when connectivity returns; confirm no crash and no stale data presented as live.
- **Evidence:** Scenario table with results.

### 4.10 Navigation
- **A:** Route tests: tab switching, list → detail → back, deep links (`dsa://files/<id>`, `dsa://invoices/<id>`), auth gate redirects (logged out → login; logged in → home), state preserved or reset as specified.
- **M:** Hardware/gesture back on Android and iOS swipe-back; deep link from outside the app; backgrounding and resuming.

### 4.11 UI behaviour
- **A:** Component rendering, accessibility labels/roles, touch-target size ≥44/48, token usage (tokens parity test from F2), status colour mapping (red/yellow/green).
- **M:** Visual review on device against the design system: spacing, typography, truncation, long text, large-text accessibility setting, safe areas, keyboard overlap, orientation (as supported).
- **Evidence:** Screenshots for each state.

### 4.12 Device compatibility
- **Matrix:** The device matrix is proposed in F1 and finalised by the owner at T1; no model list is assumed here. **Minimum for every unit:** at least one iOS and one Android device or emulator, including a small-screen phone profile and a large-text accessibility setting.
- **M:** Run the module's critical flow on each matrix entry; record device, OS version, build profile and result.
- **T1:** Full matrix on physical devices where available. Tablets only if the owner places them in scope.
- Anything not run on a physical device is labelled "emulator only".

### 4.13 Regression testing
- **A:** The full automated suite runs on every unit and passes, including all earlier modules.
- **M:** Re-verify, for every earlier **Approved** unit, a short regression checklist maintained in `docs/modules/<UNIT>/REGRESSION_CHECKLIST.md` (produced by each unit at completion). Minimum cross-cutting checks: sign-in/sign-out and wipe, navigation shell, API error/offline behaviour, previously delivered screens still render with fixtures.
- **Rule:** Regression failure is a defect in the current unit until fixed or the owner accepts it.
- **INT-1** runs the complete cross-module regression; **T1** repeats it on release-profile builds.

## 5. Security-related checks (apply to every unit that touches them)
- No token, password, or PII in logs, crash reports, analytics or fixtures.
- HTTPS only; cleartext refused in release builds (verified in T1, built in the relevant unit).
- Account numbers masked to last 4 by default.
- Cached data and downloaded PDFs removed on logout.
- `EXPO_PUBLIC_*` variables contain no secrets.

## 6. Evidence format

Each module's `TEST_REPORT.md` and `VERIFICATION_REPORT.md` must contain:
- Unit ID, date, build/commit identifier.
- Environment: device/emulator, OS, build profile, API environment (staging URL name — not credentials).
- For automated tests: command(s) executed, summary output (totals, failures), CI run link if any.
- For manual verification: criterion ID → steps → expected → actual → pass/fail/**Not verified** → evidence reference.
- Defects: ID, severity (Critical/High/Medium/Low), status, resolution or owner decision.
- Items **Not verified** with reason.

Severity guide: **Critical** — data exposure, security failure, crash on a primary flow, wrong financial value. **High** — primary flow broken or incorrect, no workaround. **Medium** — secondary flow broken, workaround exists. **Low** — cosmetic/minor.

## 7. Unit-type emphasis

| Unit type | Primary emphasis |
|---|---|
| P0, BT-n | Documented decisions; backend tests on isolated DB; web regression; backup/restore evidence |
| F1, F2, F3 | Build/bundle, CI skeleton, launch, token-parity, component tests, navigation, error mapping, config, secure-storage wrapper |
| S1 | 4.3, 4.4, 4.6, 4.9 and section 5 |
| S2 | 4.2, 4.5, 4.6, 4.9 |
| MOD-nn | 4.1, 4.2, 4.6–4.11, parity with web, 4.13 |
| INT-1 | 4.10, 4.13, cross-module logout wipe, end-to-end flows |
| T1 | 4.12, security, accessibility, performance, full regression on release profile |
| R1 | Release-profile smoke, rollback rehearsal, production verification |
