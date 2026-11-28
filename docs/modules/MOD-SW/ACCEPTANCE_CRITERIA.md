# MOD-SW — Module switches — Acceptance criteria

Draft for Gate A (2026-11-29). Each criterion names how it is checked. "Device" items are reported **Not verified** until the owner checks them on a phone.

| # | Criterion | Check |
| --- | --- | --- |
| 1 | With nothing switched off, every tab, Home card and More entry is present and behaves exactly as before (the full existing suite passes unchanged). | automated |
| 2 | Settings has two tabs, Banks and Modules; Banks behaves as before. | automated |
| 3 | Modules lists one switch per module in the groups Tabs, Home cards and More; Settings itself is not listed. | automated |
| 4 | Switching a tab module off removes it from the tab bar at once; on restores it. | automated |
| 5 | Switching a More module off removes it from the More list; Banking also blocks the transactions route. | automated |
| 6 | Switching a Home card off hides it; one card off shows the other alone; both off removes the Home tab. | automated |
| 7 | Opening a switched-off route (including by link) shows nothing, redirects to the first available place, and sends no request. | automated |
| 8 | A switched-off module starts no timer, listener or request while it is off. | automated |
| 9 | All modules off: only More remains, and Settings is reachable to switch them back on. | automated |
| 10 | The choice survives an app restart, is read before the first screen draws, and an unreadable or corrupt file means everything on. | automated (faked storage) |
| 11 | Only switched-off ids are stored; a module added later is on by default. | automated |
| 12 | Switching Telecalling off asks first and clears the imported call list; switching on again starts empty. | automated |
| 13 | Switching Telecalling off while DSA is the default calling app is blocked with a message (subject to Q1). | automated with the fake dialer; device |
| 14 | Switching off never calls the server and never changes server data. | automated (no request on switch) |
| 15 | Sign-out does not clear the choice (a UI preference); the existing wipe tests still pass. | automated |
| 16 | `npm run check` passes and both platform bundles export. | automated |
| 17 | Switches, tab changes and the redirect on a phone; Android back button after a redirect; start-up with Home off. | **Device: Not verified** |
