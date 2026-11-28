# MOD-FL — Completion Report (2026-11-26)

Status: **Implemented and automatically tested; awaiting the owner's device and live-backend verification and Gate B approval. Not Approved.**

## Delivered

- Home tab = File Logged-in: toolbar (search, Firm, Bank, New File Entry), paginated record cards, inline New / Edit form (create, update, delete), per-record Log in note with Documents, Login, PD, Legal, Valuation and Sanction panels, status dots and the red/green Log in button, Disbursement button (disabled).
- `src/api/files.ts`, `src/api/masterData.ts` (Zod-parsed); `src/features/fileLoggedIn/` (pure `notepad.ts` and `formState.ts`, hooks, 11 components); `formatDate`, `useDebouncedValue` in `src/lib`.
- DRY: one `FloatField`/`TextField`, one `SelectField` (form fields and both filters), one `QueriesPanel` (PD, Legal, Valuation, In-principle), one `Checkbox`, one `Pagination`, one `EntryForm` for New and Edit; foundation `getApiClient`, `StateView`, `Card`, `Sheet`, `Button`, `Text` reused.
- Docs: ANALYSIS, REQUIREMENTS, PLAN, ACCEPTANCE_CRITERIA, TEST_REPORT, VERIFICATION_REPORT, REGRESSION_CHECKLIST; tracker, roadmap, sequence and CLAUDE.md updated.

## Not done / decisions for the owner

1. Newest web has a "file journey" note; your screenshots show the older one — built the screenshots' version.
2. Note data is session-only (the web does not store it either); persisting it needs a DSA-Web change.
3. Disbursement pad, Accounts card, quick-add product/sales/bank dialogs, status control: not built (not in the screenshots).
4. CLAUDE.md calls MVP modules read-only; this module writes because the screenshots require it. Please confirm.
5. No auth yet: the web's endpoints are open today; when A9 auth lands the client already sends a Bearer token.

## Post-delivery defect (owner screenshot, same day)

On a phone the screen showed "No connection". Root cause: in development the API URL defaulted to `http://localhost:5001`, and on a phone `localhost` is the phone itself, so the request could never reach the computer's backend (the banner showed that URL). Fix: with no explicit `EXPO_PUBLIC_API_URL`, the development default is now `http://<Metro host>:5001` (Metro runs on the same computer as the backend); an explicit value always wins; staging/production unchanged. 3 tests added (390 total). The backend (`npm run server:dev` in DSA-Web) must be running; it was not listening on 5001 when checked.

## Sample entries (owner request, same day, temporary)

The owner's test backend has no banks, clients or files (and had no sales members), so the pickers and list were empty. On the owner's instruction, a **development build** now shows labelled sample data when the backend has nothing: 3 sample files (only for an unfiltered, empty list), and sample banks / sales members only for lists the backend left empty (`src/features/fileLoggedIn/sampleData.ts`). Samples are display-only: saving or deleting them is refused with a message, so nothing fake reaches the backend. Staging and production never show them. To be removed when the backend data is fixed. 400 tests pass (10 new).

## Owner changes after delivery (2026-11-27)

- **Disbursement note built** (owner supplied web screenshots; this reverses decision D4). Button: disabled until a final sanction amount exists, red while an amount is left, green when fully disbursed. Note: Total Sanction Amount, Remaining, Date / Amount entries (saved as typed, capped at the remaining amount, first entry locks the final amount), Total. Data is session-only, as in the web. **Conflict to resolve:** CLAUDE.md §7 forbids duplicating "disbursement caps" in the client; the web computes them client-side (UI-only), and the app mirrors that. Date is typed as text (no date-picker library is in the approved list).
- **Entry / Edit forms and card details are laid out in columns**, like the web table, scrolling sideways.
- **Tap elsewhere closes** the open form and the open note. **Dropdowns** open as a menu under the field. **Compact sizes** from `layout.ts`.
- Telecalling: Sample download fixed (cache folder created); `.xlsx` picked from Android Downloads/Drive is recognised by MIME type / first bytes. 420 tests pass.

## Unverified

Visual match on a phone; behaviour against a live backend (fake backend only); TalkBack/VoiceOver.

Next unit: none started. Waiting for the owner's instruction.
