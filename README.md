# DSA-Mobile

React Native (Expo) mobile client for the DSA loan-file and invoicing system. The backend and web app live in the separate **DSA-Web** repository.

> **Status: Mobile Foundation only.** The project shell, design system, API client, state, secure storage, configuration, error/loading conventions and tooling exist. **There are no business modules, no login and no real data screens yet.** Development is module-by-module; see [CLAUDE.md](CLAUDE.md) and [docs/progress/IMPLEMENTATION_STATUS.md](docs/progress/IMPLEMENTATION_STATUS.md).

## Requirements

- Node.js 22 LTS or newer (developed on Node 24), npm 10+
- For running on a device: an Android emulator/device (Android Studio) or an iOS simulator/device (macOS + Xcode), or EAS cloud builds (needs an Expo account)
- A **development build** (not Expo Go): the project uses `expo-dev-client`

## Setup

```powershell
npm install
copy .env.example .env.local   # then edit EXPO_PUBLIC_API_URL if needed
npm run start:go               # Metro for Expo Go (easiest: no native build needed)
npm run start:dev-client       # Metro for a development build (npm start does the same)
```

### Which QR code / URL opens where

`expo-dev-client` is installed, so plain `npm start` prints a **development-build** QR code (`exp+dsa-mobile://…`). Only an installed development build of this app can open it. **Expo Go cannot**: it shows "Can't open this project … no app on this device can handle it". To use Expo Go, run `npm run start:go` (or press `s` in the Metro terminal): the QR code becomes `exp://<your-LAN-IP>:8081`. Phone and computer must be on the same network. The app uses only modules bundled in Expo Go, and the current Expo Go supports SDK 58.

**Android and iOS only.** Expo Web is not an approved target, so `react-native-web` is intentionally not installed and `app.config.ts` sets `platforms: ['ios', 'android']`. Do not open `http://localhost:8081` in a browser: it requests a web bundle, which cannot build (`Unable to resolve "react-native-web/dist/index"`). Open the app on a device or emulator instead (QR code for a development build, or `a` / `i` in the Metro terminal). To run in Expo Go temporarily, press `s` in the Metro terminal.

Run a native development build locally with `npx expo run:android` or `npx expo run:ios`, or in the cloud with `npx eas-cli@latest build --profile development`.

## Scripts

| Command                | What it does                                                             |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run typecheck`    | `tsc --noEmit` (strict)                                                  |
| `npm run lint`         | `expo lint` (ESLint, Expo + Prettier config)                             |
| `npm run format`       | Prettier write; `npm run format:check` verifies                          |
| `npm test`             | Jest (jest-expo + React Native Testing Library); `test:ci` adds coverage |
| `npm run tokens:check` | Verifies the design-token snapshot against the sibling DSA-Web repo      |
| `npm run check`        | typecheck + lint + format check + tests (what CI runs)                   |
| `npm run doctor`       | `expo-doctor` project health check                                       |

## Environment variables

Only these two are read, and **both are embedded in the app bundle, so they must never contain secrets**.

| Variable              | Values                                     | Notes                                                                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_ENV`     | `development` \| `staging` \| `production` | Defaults to `development` only in a dev bundle. Release builds must set it (the EAS profiles do).                                                                                                                                                     |
| `EXPO_PUBLIC_API_URL` | Base URL, no trailing slash                | Defaults to `http://localhost:5001` in development. Android emulator: `http://10.0.2.2:5001`. **Physical phone: use your PC's LAN IP (`http://<ip>:5001`); `localhost` is the phone itself.** **Required and HTTPS-only** for staging and production. |

A misconfigured build shows an "App is not configured" screen instead of calling the wrong host. No production URL is configured anywhere in this repository. Non-production builds show an environment banner.

### EAS profiles (`eas.json`)

| Profile       | Environment   | Distribution                      |
| ------------- | ------------- | --------------------------------- |
| `development` | `development` | internal, development client      |
| `preview`     | `staging`     | internal (staging API, demo data) |
| `production`  | `production`  | store (not used until release)    |

Set the staging/production `EXPO_PUBLIC_API_URL` per profile as an EAS environment variable. Application identifiers (`com.example.dsamobile*`) are **provisional placeholders** and must be changed before the first store or TestFlight upload.

## No production data in development

Develop and test only against a local backend seeded with demo data (`npm run seed:demo` in DSA-Web) or the staging environment. **Never point a development or preview build at production, and never put real client data in fixtures, tests or screenshots.**

## Structure

```
src/
  app/        Expo Router routes (thin): (tabs) Home + Telecalling, (auth) placeholder
  api/        Axios client, AppError normalisation, health probe
  auth/       Session store shell (login is a later unit)
  design/     tokens.ts (1:1 from the web tokens.css), theme, base components
  features/   One folder per business module: telecalling (more to come)
  lib/        config, secure storage, query client, reporting, wipe, network, formatting
  state/      UI preferences store
  types/      Shared DTO types (copied from the web, validated with Zod)
__tests__/    Jest tests mirroring src/
docs/         Roadmap, process, standards, status, and the read-only audit under docs/reference
```

Conventions: TypeScript `strict`; server values are displayed as received (no money maths on the client); tokens only in `expo-secure-store` via `src/lib/secureStorage.ts`; no token or PII in logs (`src/lib/reporting.ts` scrubs); sign-out calls `wipeAll()` (`src/lib/wipe.ts`), which clears secure storage, the query cache and any handler a module registers.

## Telecalling module

The **Telecalling** tab reproduces the web Telecalling screen: calling queue, simulated dialer, call history, lead upload. It has no backend (the web screen has none either): calls are simulated, data lives in memory and resets when the app restarts. Upload accepts `.csv` and `.xlsx` with Name and Phone columns (not legacy `.xls`; very large `.xlsx` files may fail on device, use CSV). Phone numbers are shown masked only. Details: [docs/modules/MOD-TC/](docs/modules/MOD-TC/COMPLETION_REPORT.md).

## Documentation

- [CLAUDE.md](CLAUDE.md): project instructions
- [docs/roadmap/IMPLEMENTATION_ROADMAP.md](docs/roadmap/IMPLEMENTATION_ROADMAP.md) and [IMPLEMENTATION_SEQUENCE.md](docs/roadmap/IMPLEMENTATION_SEQUENCE.md)
- [docs/development/](docs/development): module process, testing and verification, definition of done
- [docs/modules/FND/COMPLETION_REPORT.md](docs/modules/FND/COMPLETION_REPORT.md): foundation completion report
# DSA-MOBILEAPP
