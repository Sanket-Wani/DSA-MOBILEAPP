# MOD-SW — Module switches (Settings > Modules) — Plan

Draft for Gate A (2026-11-29). **No code is written until the owner approves this plan and ACCEPTANCE_CRITERIA.md.** Requested by the owner: a Settings toggle to switch modules off completely, with their functionality, for a chosen time, without affecting anything else; analysed, DRY.

## 1. What was found (analysis of the current code)

**Navigation today**
- Bottom tabs (`src/app/(tabs)/_layout.tsx`): Home, Telecalling, Invoices, More. Expo Router's tab screen option `href: null` hides a tab from the bar (checked in `TabsClient.d.ts`).
- Home (`DashboardScreen`) holds two cards, File Logged-in and Accounts. More (`MoreScreen`) lists `MORE_MODULES` (GST, TDS, P&L, Compliance, Banking, Users, Settings); Banking also has a second route, `banking-transactions`.
- Deep links use the `dsa://` scheme, so any route can be opened without the tab bar; hiding is not enough, the route itself must refuse to work.
- Modules do not link to each other. The only cross-module code is shared components: the invoice Remarks page is used by View Invoices and the Accounts row; Settings > Banks and Banking read the same bank API.
- Background work: only Telecalling has timers (call clock) and, with MOD-DLR, an `AppState` listener and the native dialer. Every other screen loads data only while it is on screen (TanStack Query, no polling).

**Leftover partial work (found, not written by this request)**
Files dated 2026-11-28 are in the tree but not connected: `src/features/modules/{registry,ModuleGate}`, `src/state/modulesStore.ts`, `src/lib/localPrefs.ts`, `src/features/settings/{ModulesTab,BanksTab}`, and the P&L and Users route files already wrapped in `withModule`. The tab bar, More list, Home cards and Settings screen do not use them; `docs/modules/MOD-SW` and `__tests__/modules` were empty; the tracker has no MOD-SW row; none of it has tests. `tsc` is clean. The plan **reuses these pieces after a review** (they match the design below) instead of writing a second version.

## 2. Definition: what "switched off" means

1. **Hidden everywhere**: gone from the tab bar, the Home card switch, or the More list.
2. **Cannot be opened**: its routes render nothing and redirect (also from a saved `dsa://` link) to the first place still on. Nothing is mounted, so **no request, timer or listener runs**.
3. **Server data untouched**: it is a choice about this phone's screens only. Nothing is deleted or changed on the server.
4. **Screen-local state is dropped** (Telecalling's imported call list), so Telecalling asks before switching off.
5. **Switching back on** restores the module as new (no hidden stale screens).
6. **Settings and More are always on** (the switches live there). Home is not a module: it disappears only when both of its cards are off.

## 3. Design (DRY: one list, one store, one gate)

| Piece | Role |
| --- | --- |
| `features/modules/registry.ts` | The one list of switchable ids: `telecalling`, `invoices` (tabs), `files`, `accounts` (Home cards), and every `MORE_MODULES` route except `settings`. Built from `MORE_MODULES`, so a new More module becomes switchable automatically. Also `homeEnabled`, `firstAvailablePath`. |
| `state/modulesStore.ts` (Zustand) | Only the **switched-off** ids; a module added later is on by default. Read synchronously at start so the first screen is right (no flash). |
| `lib/localPrefs.ts` | Small JSON file in the app's document folder via `expo-file-system` (already installed). No new library; never used for secrets. Failure-safe: unreadable file means everything on. |
| `features/modules/ModuleGate` / `withModule(id, Screen)` | Renders nothing when off and redirects only while the screen is focused (a hidden tab that stays mounted must not yank the user away). |
| Consumers | Tab layout (`href: null` + gate), `MoreScreen` (filter), `DashboardScreen` (cards), every route file under `(tabs)` (gate), Settings > Modules (switches). |

**Settings screen**: becomes two tabs using the existing `Segments`: **Banks** (the current screen, already extracted to `BanksTab`) and **Modules** (one `Switch` per module in three groups: Tabs, Home cards, More; a "Switch all modules on" button; the web has a single Banks tab, so Modules is an app-only addition). The More entry description is updated.

**Persistence decisions**: kept per device, **not cleared on sign-out** (a UI preference, not data; the A10 wipe covers tokens, cache and files). When login exists, store it per user.

## 4. Edge cases and rules

| Case | Behaviour |
| --- | --- |
| All modules off | Tab bar shows only More; More shows Settings only. Always reachable, so nothing is locked. |
| Home cards | One off: the other shows alone; both off: Home tab disappears; first card on is the default. |
| Open at start with Home off | The `(tabs)` anchor lands on Home, whose gate redirects to the first available path (Telecalling, Invoices, then More). |
| Deep link to an off module | Gate redirects; no request is made. |
| Banking off | Both `banking` and `banking-transactions` are gated by the one id. Settings > Banks stays (it belongs to Settings). |
| Invoices off, Accounts on | Accounts rows still open Remarks (shared component, part of the Accounts card). To confirm (Q2). |
| Telecalling off | Confirmation: the imported call list is cleared. Unmounting stops the call clock and listeners. |
| **Telecalling off and DSA is the default calling app (MOD-DLR)** | A JS switch cannot stop the Android phone from giving incoming calls to DSA's in-call service, so switching off must not leave calls unanswerable. Proposed guard (Q1): block the switch-off with a message to release the default calling app first (a button opens the system setting). The same hook protects MOD-DLR P2. |
| Module switched off during a running action | Switches are only reachable in Settings, so no module screen is in front; an upload or save already sent finishes on the server. |
| Cached server data of an off module | Stays in memory until it expires or the app restarts (not a security wipe). Optionally dropped on switch-off to free memory (Q3). |

## 5. Files

New: `__tests__/modules/*`, this plan's companion docs. Reviewed and kept: the leftover files in section 1 (changes only where review finds a defect).
Changed: `(tabs)/_layout.tsx`, `(tabs)/{index,telecalling,invoices}.tsx`, `(tabs)/more/*.tsx` (gate each), `more/MoreScreen.tsx`, `dashboard/DashboardScreen.tsx`, `settings/SettingsScreen.tsx` (tab shell), `more/modules.ts` (Settings description), tracker and `CLAUDE.md` line.
Not touched: any module's logic, the API layer, DSA-Web, design tokens.

## 6. Steps (one gate after the last)

1. Review the leftover pieces and write tests for registry, store (with a faked storage file) and gate.
2. Wire the tab bar and Home cards; gate every route.
3. Wire More and the Settings Modules tab (with the Telecalling confirmation and the default-dialer guard).
4. Regression: the full suite with nothing switched off must be identical to today; then per-module off cases.
5. Docs, tracker, report. **Gate B (owner verifies on the phone).**

## 7. Questions for the owner

- **Q1** Telecalling off while DSA is the default calling app: block with a message (recommended), or allow and keep incoming calls working?
- **Q2** Should Invoices off also remove Remarks from the Accounts card? (Recommended: no, it is part of Accounts.)
- **Q3** Drop an off module's cached data from memory on switch-off? (Recommended: yes, cheap and tidy.)
- **Q4** Keep the choice per device after login exists, or per user? (Recommended: per user once login exists.)

## 8. Risks

- Hiding a tab while keeping its screen registered can leave a stale screen mounted: covered by the gate and tests.
- The synchronous file read runs at start-up: tiny file, failure-safe; not verified on a device.
- Not verified here: behaviour on a real phone, Android back-button handling after a redirect, MOD-DLR default-dialer case (needs the device).
