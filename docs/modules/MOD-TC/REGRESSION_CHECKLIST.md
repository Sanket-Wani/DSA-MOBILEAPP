# MOD-TC Telecalling — Regression Checklist (for later units)

Short checks every later unit re-runs so Telecalling keeps working.

**Automated:** `npm run check` passes, in particular `__tests__/telecalling/*` (140 tests) and the navigation tests (two tabs; removed routes return not-found).

**Manual (Expo Go via `npm run start:go`):**
1. The tab bar shows Home and Telecalling; tapping Telecalling opens it, tapping Home returns.
2. The queue shows 8 seed leads with masked numbers; Call → dialer (DIALING… → CONNECTED) → End Call → "Called • MM:SS" and a history log.
3. Upload a 2-row CSV → green banner and 2 leads; ✕ restores the 8.
4. Sample opens the share sheet.
5. Sign-out (when S1 exists) must clear nothing here: Telecalling holds no tokens or server data, only in-memory leads. If a future unit adds persistence, add the lead data to `onWipe` so sign-out removes it.
