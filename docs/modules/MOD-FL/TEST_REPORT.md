# MOD-FL — Test Report (2026-11-26)

All commands were executed in this session.

| Command | Result |
| ------- | ------ |
| `npx tsc --noEmit` | no errors |
| `npx eslint src` | clean |
| `npm run check` (typecheck, lint, prettier, `jest --ci --coverage`) | exit 0; **24 suites, 387 tests passed** (321 before; +66 for MOD-FL); coverage 94.2 % statements / 86.2 % branches / 90.2 % functions / 95.3 % lines overall |
| `npx expo export --platform android --platform ios` | exit 0; both release bundles contain "File Logged-in", "Add Co-borrower" and "Calling Queue" |
| `npm audit --audit-level=high` | exit 0 |
| `npx expo start --go --port 8098` + `curl` | packager running; Android manifest served; Android dev bundle HTTP 200 (6 MB). The dev bundle loads routes lazily, so screen code is not in it; the release bundles above are the proof it is bundled. Server stopped afterwards |

## New automated tests (`__tests__/fileLoggedIn/`)

- `notepad.test.ts` — amount grouping and cap; PD/Legal/Valuation/Login status; Sanction (both amounts, one, none); Documents (all ticked, query boxes, new co-borrower); Log in button only when all six complete; document reducers (add/remove/rename/tick, ids never reused, no mutation); Completed auto-tick from the Documents tab.
- `formState.test.ts` — defaults, empty master data, missing-field wording and "Bank n" numbering, payload building (trim, upper-case GSTN, numeric ids), editing preserves hidden email/phone/status/sanction amount, "URP" shown blank, single-bank fallback, messages, id without hyphens.
- `api.test.ts` — list query parameters, Disburse hidden, nulls tolerated, wrong shape rejected, get, id preview, create (one id per bank), PUT full body, DELETE message, 409 text kept, 5xx never raw; master data; `formatDate`.
- `screen.test.tsx` (30 tests against an in-memory fake of the DSA-Web endpoints, `__tests__/helpers/fakeBackend.ts`) — card blocks and fallbacks; pagination text/next/hidden; debounced search + clear; firm and bank filters; empty and error+retry states; New File Entry defaults, id preview, add/remove bank; validation; create payload, message, refresh, dismiss; 409 and 5xx handling; Edit in place, second tap closes, PUT preserves hidden fields, delete confirmation and message, open failure; Log in note (six titles, one open at a time, Disbursement disabled, co-borrowers, Submitted tag, queries incl. Document needed and clearing, Login complete, Sanction amounts and cap, Documents-tab ticking, button turns green only when all complete, per-file separation, no network traffic for note data).
- Existing `navigation.test.tsx` still passes (Home now renders the screen).

## Not tested

Real network behaviour (the fake backend is shaped from the route handlers, not the live server), device rendering, accessibility with TalkBack/VoiceOver, behaviour with real-size data sets.

Tooling change: `__tests__/helpers/` added to Jest `testPathIgnorePatterns` so the shared fake backend is not run as a test.
