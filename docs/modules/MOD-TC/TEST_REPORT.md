# MOD-TC Telecalling — Test Report

> Automated tests, actually executed on 2026-11-26 after the last code change. Manual verification is in VERIFICATION_REPORT.md.

## Commands and results

| Command | Result |
|---|---|
| `npm run check` (typecheck + lint + format check + tests with coverage) | **Exit 0** |
| Tests | **20 suites, 321 tests, all passed** (foundation: 165 before this module; MOD-TC adds 156 including 13 for the full-screen call view) |
| Coverage | All files 93.3% statements; `features/telecalling` 96.7% statements, 92.6% branches. Uncovered: the scroll-to-section calls in `TelecallingScreen.tsx` (need real layout), one `maskPhoneNumber` fallthrough, the seed fallbacks |
| `npx expo export --platform android --platform ios` | Both Hermes bundles built (6.4 MB each, +0.2 MB with the module) |
| `npx expo-doctor` | 20/20 checks passed |
| `npm audit --audit-level=high` | Exit 0: **0 high, 0 critical**. 22 moderate advisories, all in dev tooling (Jest/glob/minimatch via Expo), none from the new packages |
| Dev server (`expo start --go`) | Manifest HTTP 200; Android bundle HTTP 200 (12.8 MB dev bundle, 3812 modules) and it contains the Telecalling code (verified by string search) |

## What the 140 new tests cover

| File | Tests | Covers |
|---|---|---|
| `phone-time.test.ts` | masking table (web rules), `formatDuration`, `formatDateTime` (web format, AM/PM edges), initials | R-16, AC-14 |
| `callState.test.ts` | seed (8 leads, 2 completed, 2 "Earlier" logs), start, connect-only-when-dialing, tick-only-when-connected, toggles, one disposition, keypad, end (default "Completed", newest log first, unique ids), second call ends the first, same-lead no-op, upload replace/clear, reset | R-03, R-08, R-11, R-12, R-14 |
| `filter-layout.test.ts` | search by name / masked / raw digits, All/Pending/Done, list windowing (offset clamp, overscan, 100k rows bounded) | R-04, N-07 |
| `leadsFile.test.ts` | CSV parser (quotes, escaped quotes, CRLF, BOM), header aliases, numeric cells, skipped rows, every error message, **real Excel `.xlsx` files written by `openpyxl`** (valid, wrong columns, header-only), `.xls` refusal, wrong types, 5 MB cap, damaged file, parser error never leaked, sample CSV round trip | R-14, R-15, N-05, N-06 |
| `screen.test.tsx` | full screen: panel contents, masked-only rendering, no network/API code in the module, search/tabs, call flow with fake timers (dialing 1.4 s, ticks, controls, chips, keypad, end, In Call button, second call), history panel, upload success/reset/clear and every error banner, sample share + failures, animations on/off (connected, muted, reduced motion), interval and animation cleanup on unmount | R-01…R-17, N-03, N-04, N-08 |
| `navigation.test.tsx` (rewritten) | tab bar is exactly Home and Telecalling; switching tabs; direct link to `/telecalling`; `/gallery`, `/files`, `/invoices`, `/more` are not-found | R-01 |
| `reporting.test.ts` (+1) | phone-like keys are scrubbed | N-05 |

## Defects found by testing and fixed
| Defect | Fix |
|---|---|
| Real `.xlsx` could not be read in the test environment (`await import()` is not transformed by Jest) | Static import (Expo's inline requires already defer evaluation). Node run of the same file proved the library itself works |
| List windowing rendered an empty window when the scroll offset exceeded a shrunk list (search/filter) | `visibleRange` clamps the offset; the table also restarts at the top when the search, tab or file changes |
| Upload/Success banners were not focusable as one unit for screen readers | Banners are `accessible` with the `alert` role |
| Bold green "Call" in the idle hint rendered at 16 dp (the shared `Text` resets the size) | Explicit 13 dp / 20 line height |
| Two text styles lacked a line height (taller than the web) | Added |
| A test counted all pending timers, which include test-environment timers | Replaced by "every interval is cleared" and "no timer keeps re-scheduling after unmount" |

## Known limits of these tests
They run on Node with React Native test mocks, not on Hermes or a phone: native animation, real text widths, share sheet, file picker and the `.xlsx` reader on Hermes are verified only by the owner (VERIFICATION_REPORT.md).
