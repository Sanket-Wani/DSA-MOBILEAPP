# MOD-FL — Verification Report (2026-11-26)

| AC | Verified how | Result |
| -- | ------------ | ------ |
| AC-01 … AC-16 | Automated tests (see TEST_REPORT) | Passed |
| AC-17 | `npm run check`, `expo export`, `npm audit`, dev-server manifest and bundle | Passed |
| AC-18 Visual match with the five screenshots | **Not verified.** I cannot see a device. The layout is a necessary phone adaptation (cards instead of a table; bottom-sheet pickers); colours, labels and copy are taken from the web CSS/JSX. The screenshots show an older note design than the newest web code; the screenshot version was built | Owner to check on a phone |
| AC-19 Live backend | **Not verified.** No DSA-Web backend or staging URL was available. Contract is from reading `server/routes/files.ts`; the app's `EXPO_PUBLIC_API_URL` must point at a running DSA-Web | Owner to check |

## Manual checklist for the owner (phone, Expo Go via `npm run start:go`, backend running)

1. Home tab opens "File Logged-in"; records load; search, Firm and Bank filters, paging work.
2. New File Entry: id preview appears; Save with a blank form lists missing fields; a valid save shows the message and the new card.
3. Edit a card: form opens in place with Update and Delete File; Update and Delete behave.
4. Log in: six titles; Documents panel with + Add Co-borrower; add a query; Login complete; Sanction amounts; button turns green when all six are done.
5. Compare each screen with your screenshots and list any visual differences.

## Known limits

Note data is lost when the app restarts (same as reloading the web page). Disbursement button is disabled (no pad built). No status control in the form (as in the screenshots/web form).
