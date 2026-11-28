# MOD-FL — Regression Checklist (2026-11-26)

| Area | Check | Result |
| ---- | ----- | ------ |
| Foundation | Full `npm run check` after the change | Passed (387 tests) |
| Navigation | Tabs still Home · Telecalling; removed routes still not-found; Home is the anchor for path-less URLs | Passed (`navigation.test.tsx`) |
| Telecalling | All 321 earlier tests unchanged and passing | Passed |
| Platforms | iOS + Android only, no web dependency | Passed (`platforms.test.ts`) |
| Bundles | `expo export` android + ios | Passed |
| Shared code touched | `lib/format.ts` (added `formatDate`, existing functions unchanged), `api/index.ts` (two exports), `package.json` (Jest ignore pattern) | Existing tests pass |
| On device | Telecalling and tab bar after this change | **Not verified** (owner) |
