# MOD-SW — Module switches — Test report (2026-11-29)

Gate A: approved by the owner on 2026-11-29 with the plan's defaults (Q1 block Telecalling off while DSA is the default phone app; Q2 Remarks stays in the Accounts card; Q3 drop the module's cached data; Q4 per user once login exists).

## Commands run

| Command | Result |
| --- | --- |
| `npm run check` (typecheck, lint, format check, all tests with coverage) | Passed: 44 suites, 751 tests |
| `npx jest __tests__/modules` | Passed: 46 tests (logic 19, screens and routes 27) |
| `npx expo export --platform android --platform ios` | Both bundles exported |

## Built

`src/features/modules/{registry,ModuleGate,switching}`, `src/state/modulesStore.ts`, `src/lib/localPrefs.ts`, `src/features/settings/{SettingsScreen,ModulesTab,BanksTab}`, the tab layout, `MoreScreen`, `DashboardScreen`, and a gate on every tab and More route. The first five files were found already in the project (unconnected) and were reviewed and kept.

## Defect found by testing, and fixed

An off-then-on cycle kept the Telecalling screen's state (an upload error shown before switching off was still there afterwards). Cause: inactive tabs are frozen and do not re-render, so the "off" state was never drawn and the screen never unmounted. Fix: each switch-off adds to a per-module counter in the store, used as the screen's `key`, so the screen always starts fresh; the Home cards use the same counter. Pinned by a test.

## Acceptance criteria evidence

| # | Evidence |
| --- | --- |
| 1 | Whole existing suite passes unchanged with nothing switched off (one test adjusted: the Settings screen now has a Banks tab and a Banks heading, as the web does) |
| 2, 3 | Settings tabs and the ten switches (no switch for Settings) tested |
| 4, 5, 6 | Tab bar, More list, Home cards (one card alone, both off removes Home) tested |
| 7, 8 | Links to switched-off modules redirect and make no request (Banking, the transactions route, each More module, Telecalling, Invoices); the control case makes its request |
| 9 | Everything off: only More remains and opens, Settings reachable |
| 10, 11 | Saved choice read before the first screen; unreadable or wrong values mean everything on; only switched-off ids stored |
| 12 | Telecalling confirmation; screen state is gone after off and on |
| 13 | Refused with the default phone app, or when it cannot be checked; "Open phone settings" button; allowed otherwise |
| 14 | No write request when a switch changes |
| 15 | The sign-out wipe leaves the choice in place |
| 16 | `npm run check` and both exports pass |
| 17 | **Not verified: needs a phone** |

## Not verified

Behaviour on a real phone: the switches, tab bar changes, the redirect and the Android back button after it, start-up with Home off, reading and writing the preference file on a device, and the default-phone-app guard (the native dialer was never compiled here).
