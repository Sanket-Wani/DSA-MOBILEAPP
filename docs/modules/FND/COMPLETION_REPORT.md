# Mobile Foundation (F1 + F2 + F3) — Completion Report

> **Status: Completed, awaiting owner review.** Not Approved. Executed as one owner-authorised phase (2026-11-26) under the foundation exception in [MODULE_DEVELOPMENT_PROCESS.md §7a](../../development/MODULE_DEVELOPMENT_PROCESS.md): no Gate A pause, one report.

## 0. Post-completion defect: web bundling failure on `expo start` (found by the owner, fixed)

**Symptom:** after `npm start`, Metro printed `Web: http://localhost:8081` and a web request failed with `Unable to resolve "react-native-web/dist/index" from "node_modules/expo-router/build/renderRootComponent.js"`.

**Evidence:** the owner's terminal log showed Metro starting normally with the development-build QR code, and only "Web Bundling failed". Reproduced on a separate port by requesting each platform bundle from the dev server: Android **200** (12.2 MB), iOS **200** (12.2 MB), web **500** with the same error.

**Root cause:** not a missing package. `app.config.ts` did not set `platforms`, so Expo resolved `['ios','android','web']` and `expo start` offered and served a web target. Web needs `react-native-web`, which is an *optional* peer of both `expo` and `expo-router` and was correctly not installed, because Expo Web is not an approved target (audit docs 09, 10, 13, 14; roadmap and `CLAUDE.md` list Expo Web as deferred). Dependency versions are compatible: SDK 58 / RN 0.88 / Expo Router 58; Expo's own pin for the web package is `react-native-web ~0.21.4`.

**Why the earlier verification missed it:** it ran `expo export --platform android --platform ios` (which never touches web or the dev server) but never started `expo start`. Added to the testing standard.

**Fix (one line of config, no new dependency):** `platforms: ['ios', 'android']` in `app.config.ts`, plus a regression test (`__tests__/app/platforms.test.ts`) and README/`CLAUDE.md`/testing-standard notes. `react-dom` stays: it satisfies a non-optional peer of Expo Router's nested UI packages and prevented an npm resolution error; it is not a web feature.

**Result:** the startup output no longer shows the Web line. A direct request for a web bundle still returns 500, because Metro answers any platform it is asked for; opening the Metro URL in a browser is unsupported (documented). Android and iOS bundles still return 200. `npm run check` exit 0 (14 suites, 161 tests); `expo-doctor` 20/20.

**Still Not verified:** a real launch on an Android emulator/device or iOS simulator/device (no Android SDK/Xcode on this machine).

## 0a. Post-completion defect 2: "Can't open this project" in Expo Go (found by the owner, fixed)

**Symptom (screenshot):** Expo Go on an Android phone listed the dev server (`DSA (Dev)`, `exp://172.16.16.107:8081`, so the network path worked) but scanning the QR code failed with "Expo Go couldn't open `exp+dsa-mobile://?__expo_url=…` because no app on this device can handle it."

**Root cause:** the QR code was a *development-build* deep link. The project includes `expo-dev-client` (approved decision A2: development builds), so `expo start` defaults to development-build mode, prints "Scan the QR code above to open in a development build", and encodes `exp+dsa-mobile://…`. That scheme is registered only by an installed development build of this app. No development build exists yet (no Expo account, no Android SDK), and Expo Go does not register that scheme. Nothing was wrong with the app, SDK or bundle.

**Evidence (verified, not assumed):** `expo start --go` prints "Scan the QR code above to open in Expo Go" with `exp://172.16.16.107:<port>`; the manifest fetched with Expo Go-style headers is valid (name `DSA (Dev)`, SDK 58.0.0, platforms `ios, android`); the Android bundle it points to returns HTTP 200 (12.2 MB, 3722 modules, bundled in ~4 s); Expo's public version API lists Expo Go for Android 58.0.6 as supporting SDK 58.

**Fix:** added `npm run start:go` (`expo start --go`) and `npm run start:dev-client`; README now explains which QR code opens where and what this error means. The approved architecture (development builds) is unchanged; plain `npm start` still targets a development build.

**Not verified:** the app rendering on the owner's phone (no device here). Owner action: `npm run start:go`, scan the new QR code in Expo Go, and report what appears.

## 0b. Post-completion defect 3: app opened on the Sign in placeholder instead of Home (found by the owner, fixed)

**Symptom (screenshot, running in Expo Go on an Android phone):** after the Expo Go fix the app opened, but on the `Sign in` placeholder, with no tabs, instead of Home.

**Root cause:** with no path in the start URL, Expo Router falls back to the first route in its sort order, and `(auth)` sorts before `(tabs)`. Expo Go opens the project with the path-less URL `exp://<host>:8081`. The root layout had no anchor, and the order of `<Stack.Screen>` elements does not affect this. My earlier navigation test only started from `/`, which does resolve to Home, so it passed.

**Evidence (reproduced, not assumed):** a test started the router from four URL forms. Before the fix `exp://172.16.16.107:8081` opened `/login` while `/`, `''` and the trailing-slash form opened Home; after the fix all four open Home. The router source confirms `sortRoutesWithInitial` and that SDK 58 reads `unstable_settings.anchor` (`initialRouteName` is deprecated and logs a warning).

**Fix:** `export const unstable_settings = { anchor: '(tabs)' }` in `src/app/_layout.tsx`, with an explanatory comment, and a permanent regression test (four start URLs must open Home, never Sign in). The anchor is present in the Android bundle served by the dev server (HTTP 200). `/login` still opens when requested directly.

**Also documented:** on a physical phone `localhost` is the phone itself, so `EXPO_PUBLIC_API_URL` must be the PC's LAN IP once API calls exist (README, `.env.example`). No API calls exist yet. The floating gear button in the screenshot is Expo Go's developer-menu button, not part of this app.

**Result:** `npm run check` exit 0 (14 suites, 165 tests). **Not verified:** the corrected screen on the owner's phone after reload.

## 0c. Later owner decision: navigation simplified (2026-11-26)
After reviewing the Telecalling build, the owner decided that the tab bar is **Home · Telecalling** only. The placeholder Files, Invoices and More tabs and the component gallery (a foundation deliverable) were **removed**, and Telecalling moved into the tab bar. The statements below about those tabs and the gallery describe the foundation as first delivered. Design-system components remain in `src/design/components` and are covered by tests.

## 1. Scope

Delivered exactly the authorised scope: Expo + React Native + TypeScript project; approved folder architecture; navigation; design tokens and reusable UI; API client infrastructure; state management; secure-storage infrastructure; environment handling; common error/loading handling; lint, format and test tooling.

**Not built (by instruction):** any business module, login, endpoint module or Zod schema for business data, Telecalling, push notifications, biometrics, file upload.

## 2. Stack as installed

Expo SDK **58.0.26**, React Native **0.88.1**, React **19.3.0**, TypeScript **6.0.3** (`strict`, `noUncheckedIndexedAccess`), Expo Router 58.0.32, Axios, TanStack Query 5, Zustand 5, Zod 4, `expo-secure-store`, `expo-dev-client`, `expo-build-properties`, `@react-native-community/netinfo`, `lucide-react-native`, `react-native-svg`, `react-dom` (peer of Expo Router). Dev: Jest 30 + jest-expo + React Native Testing Library 14, ESLint 9 (`eslint-config-expo`), Prettier 3, `@types/node`.

## 3. Results (actually executed on 2026-11-26)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | 0 errors |
| Lint | `npm run lint` | 0 errors, 0 warnings |
| Format | `npm run format:check` | clean |
| Tests | `npm run test:ci` | **13 suites, 160 tests, all passed**; coverage 89.7% statements, 79.2% branches |
| Combined | `npm run check` | exit code 0 |
| Project health | `npx expo-doctor` | 20/20 checks passed |
| Bundling | `npx expo export --platform android --platform ios` | both Hermes bundles built (iOS 6.2 MB, Android 6.1 MB) |
| Token source | `npm run tokens:check` | snapshot identical to the web `tokens.css` |
| Token parity | `__tests__/design/tokens-parity.test.ts` | all 76 web tokens match `tokens.ts` 1:1 |
| Navigation | `__tests__/app/navigation.test.tsx` | tabs, tab switching, env banner, auth route, gallery, not-found |

### Verified on a real device (owner screenshots, 2026-11-26)
On a physical Android phone in **Expo Go** (SDK 58, over the LAN to the dev server), nine screenshots show: the app opening on **Home** with the tab bar (Home, Files, Invoices, More) and the `DEVELOPMENT · http://localhost:5001` environment banner; the Files, Invoices and More placeholders with the active tab highlighted; More → **Component gallery**; and in the gallery the text styles (including `₹12,34,567.50` Indian grouping and the masked account `••••••••9012`), all button variants (loading and disabled states), the payment-status badges (red/yellow/green), the skeleton, empty and error states with "Try again", and the offline banner. Safe areas, tab icons and touch sizes look correct. The floating gear/"Tools" button is Expo Go's own.

This was observed by the owner and reported through screenshots; Claude did not run the device. It covers Android + Expo Go only.

### Not verified (reason)
- **Launch on an iOS device/simulator or an Android emulator, or in a development build**: no Xcode/Android SDK here and no development build exists. Android in Expo Go is verified above.
- **EAS development build**: no Expo account configured.
- **CI workflow run**: `.github/workflows/ci.yml` is a skeleton; no repository host exists yet. The same steps were run locally.
- **Manual visual, accessibility (screen reader), large-text and small-screen review**: needs a device. Accessibility roles/labels and 44/48 touch targets are covered by component tests only.
- **Contract tests against staging, auth, real API calls**: out of scope for the foundation; no staging exists.

## 4. What was built

| Area | Files | Notes |
|---|---|---|
| Config/build | `app.config.ts`, `eas.json`, `.env.example` | `development`/`preview`/`production` profiles; cleartext HTTP only in development builds; no production URL anywhere; provisional bundle ids `com.example.dsamobile*` |
| Environment | `src/lib/config.ts` | Zod-validated; HTTPS enforced outside development; misconfigured build shows an "App is not configured" screen; env banner in non-production |
| API client | `src/api/client.ts`, `errors.ts`, `health.ts` | Axios, 15 s default timeout (30 s download / 60 s upload constants), injectable Bearer-token and single-attempt 401 hooks (S1 will implement), `AppError` normalisation (5xx never shows server text; 409/422 bodies preserved), `/api/health` probe |
| State | `src/auth/sessionStore.ts`, `src/state/prefsStore.ts`, `src/lib/queryClient.ts` | Minimal Zustand; TanStack Query client (retries only transient errors; no automatic mutation retry) |
| Secure storage | `src/lib/secureStorage.ts`, `src/lib/wipe.ts` | SecureStore only (device-only accessibility); `wipeAll()` for sign-out clears secure storage, the query cache and any registered handler; a test asserts AsyncStorage is never imported |
| Errors/logging | `src/lib/reporting.ts`, `ErrorBoundary`, `ErrorState`, `StateView` | Vendor-neutral reporter; scrubs tokens/passwords/Authorization; loading/empty/error/offline conventions |
| Design | `src/design/tokens.ts`, `theme.ts`, `components/*` | Tokens ported 1:1 from the web; light theme; Text, Button, Card, Badge (+ payment-status mapping), ListItem, Sheet, EmptyState, ErrorState, Skeleton, Toast, Offline/Env banners, Screen |
| Navigation | `src/app/*` | Tabs Home · Files · Invoices · More (placeholders), `(auth)/login` placeholder, `gallery` (non-production only), not-found; deep-link scheme `dsa` configured |
| Tooling | `eslint.config.js`, `.prettierrc.json`, `jest.setup.ts`, `scripts/check-tokens.js`, `.github/workflows/ci.yml` | CI has typecheck, lint, format, tests, bundle check, `npm audit --audit-level=high`, secret scan |
| Docs | `README.md`, status/roadmap/sequence/`CLAUDE.md` updates | |

## 5. Industry-standard choices made (documented, not asked)

- **Routes in `src/app/`** (the Expo SDK 58 convention) rather than a root `app/`; everything lives under `src/`.
- **npm** as package manager; **Node 22 LTS+** requirement.
- **System font** (Inter not bundled), **light theme only**, mobile body text 16 and touch target 44 pt (iOS) / 48 dp (Android) — kept outside `tokens.ts` so that file mirrors the web exactly.
- **Token parity** uses a vendored snapshot of the web `tokens.css` (`src/design/tokens.source.css`) plus `npm run tokens:check` against the sibling DSA-Web repo.
- **Zod used only for config** in the foundation; React Hook Form and the AsyncStorage query-cache persister were **not installed** because nothing in the foundation uses them (they arrive with S1/S2).
- **`expo-build-properties`** added to restrict cleartext traffic to development builds; **`react-dom`** added because it is a peer dependency of Expo Router; **`lucide-react-native`** is mapped to its CommonJS build in Jest.
- **Typed routes not enabled** (generated types would make typecheck depend on a dev-server run).
- **Explicit `types`** in `tsconfig.json` (TypeScript 6 no longer loads `@types/*` automatically).

## 6. Issues found and fixed during the work

| Issue | Fix |
|---|---|
| npm peer conflict: `react-dom@19.3.1` needs `react@^19.3.1`, SDK pins 19.3.0 | Installed the SDK-matched `react-dom` through `expo install` |
| TypeScript 6 did not see Jest/Node types | Declared `types: ["jest", "node"]` |
| Jest could not load lucide's ESM build | Mapped the package to its CJS build |
| Test regexes matched a comment / were mis-escaped; token-count threshold off | Corrected tests |
| `expo-router` test helper is async | Awaited `renderRouter` |
| 6 ESLint errors (ref read during render in `Skeleton`, missing display name, globals in scripts) and 3 warnings | Fixed; rule noise from `axios` named-member rule disabled with a comment |
| Prettier drift; README was a UTF-16 stub | Formatted; README rewritten as UTF-8 |

## 7. Deviations, risks and open items

- **Deviation from the standard lifecycle:** no Gate A document set, by owner directive; this report is the single record.
- **`npm audit`: 3 moderate advisories** (`minimatch` via Expo's `@expo/fingerprint`, build-time tooling). The offered fix downgrades Expo to SDK 52, so it was **not** applied. The CI gate is `--audit-level=high`.
- **Placeholders:** bundle identifiers and CI host; staging/production URLs are not configured (Deferred, roadmap §7.2).
- **Dependencies are newer than much reference material** (SDK 58, RN 0.88, TS 6); API details were taken from the installed type definitions, not memory. Future modules should do the same.
- **Web repo:** `tokens.css` was read; DSA-Web was not modified.

## 8. Setup

```powershell
npm install
copy .env.example .env.local
npm run check        # typecheck + lint + format check + tests
npm start            # Metro, for a development build (npx expo run:android | run:ios | eas build --profile development)
```

Full instructions: [README.md](../../../README.md).

## 9. Next step

Work stops here. On the owner's instruction, **MOD-TC (Telecalling) analysis** begins, using the full lifecycle ([sequence §8a](../../roadmap/IMPLEMENTATION_SEQUENCE.md)). Nothing further starts automatically.

## 10. Definition of Done (foundation)

| Item | State |
|---|---|
| Authorised scope implemented, nothing extra | Yes |
| Tests actually executed after the last change | Yes (`npm run check`, exit 0) |
| API integration verified | N/A (no live API; client verified against a mocked adapter) |
| UI behaviour verified on devices | **Partly**: Android + Expo Go on a physical phone (owner screenshots). iOS, emulator, development build, large-text and screen-reader checks Not verified |
| Regression | N/A (first unit) |
| Documentation updated | Yes |
| Completion report | This document |
| Owner approval | **Pending** |
