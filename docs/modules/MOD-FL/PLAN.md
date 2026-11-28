# MOD-FL — Plan

Gate A: the owner asked for the module to be implemented in the same message that supplied the screenshots, so this plan
is implemented directly; the owner can still reject any decision recorded here at Gate B.

## Structure (DRY, thin routes)

```
src/app/(tabs)/index.tsx                  -> <FileLoggedInScreen />
src/api/masterData.ts                     products / sales members / banks / firms (Zod)
src/api/files.ts                          list / get / previewId / create / update / remove (Zod, envelope normalised)
src/features/fileLoggedIn/
  types.ts           Zod schemas + form types (single source of truth)
  format.ts          fileDisplayId, dateLabel (reuses lib/format), amount grouping
  stageStatus.ts     pure: queryStageStatus, stage / documents / sanction / login-button status
  notepad.ts         pure reducers for the session-only note data (queries, docs)
  formState.ts       pure: initial form, validation (missing fields), payload builder
  hooks.ts           useMasterData, useFileList, useFileMutations (TanStack Query)
  palette.ts layout.ts
  components/
    FileLoggedInScreen, Toolbar, FileCard, EntryForm, FloatField, SelectField (Sheet picker),
    Pagination, ConfirmDelete, Notepad (strip + titles + panel host),
    DocumentsPanel, QueriesPanel (PD/Legal/Valuation/In-principle), LoginPanel, SanctionPanel
```

Shared pieces are written once: `FloatField` (all inputs), `SelectField` (all four dropdowns + filters), `QueriesPanel`
(four stages), `Pagination`.

## Order of work

1. Pure logic + tests (status, notepad, form).  2. API modules + Zod + tests (mock adapter).  3. Hooks.
4. List screen (toolbar, cards, pagination, states).  5. Entry form (new / edit / delete).  6. Notepad + panels.
7. Wire tab, navigation test update, docs.  8. `npm run check`, bundle export, dev-server check, audit.

## Decisions (defaults, owner may overrule at Gate B)

D1 screenshot version built, journey timeline not · D2 note data session-only · D3 writes through web endpoints ·
D4 Disbursement button disabled, no pad · D5 Home tab hosts the screen, Accounts omitted · D6 no status control, new = WIP ·
D7 dropdowns = bottom sheet · D8 no quick-add dialogs.

## Change 2026-11-29: lead tabs and card layout (owner request, reference mock-up)

- Layout from the owner's reference: "Welcome Sanket" + Mavin Credit logo, In-Process / Completed / Lost folder tabs, a grey panel titled "<Tab> leads", compact lead cards (product tile, company, status pill, firm, bank, source). The existing toolbar (search, Firm, Bank, New File Entry), pagination, edit form and Edit / Log in / Disbursement buttons stay inside the panel and behave as before.
- **Tab = the file's server status** (`src/features/fileLoggedIn/tabs.ts`, one table): In-Process = WIP, Document Pending, IP Pending, Valuation, Legal, Query, Sanction (+ Eligible, In Progress); Completed = Disburse, Disbursement, Approved; Lost = Rejected from Bank, Cancelled, Qualification Issue (Rejected by Firm), Hold. Lost chips: Bank Rejected = Rejected from Bank, Client Cancelled = Cancelled, Dropped = Qualification Issue + Hold. Filtering is done by the server (`status` list on `GET /api/files`); no change to DSA-Web.
- **Not used:** the owner's amount rule (Completed when disbursed amount equals sanction amount). The Disbursement note is session-only on the phone (D2), so the server cannot answer it. Doing it needs disbursement amounts read from or saved to the server and a sum that the thin-client rule says must come from the server; recorded as an open item.
- The Completed tab now shows disbursed files, which this screen hid before (as the web does).
- The welcome name is the constant `WELCOME_NAME` ("Sanket") until login exists.

## Change 2026-11-29 (2): file journey, icon Edit, stacked edit form (owner request)

- **File journey built** (reverses D1 "journey timeline not built"; owner: "exactly same as web"). The Log in and Disbursement buttons are replaced by the web's Status column: Login (Documents, Personal Discussion, Valuation, Legal), Sanction (In-principle, Final), Disbursement, with timeline nodes, connecting lines, red/green dots and the pulsing red ring (`components/JourneyTracker.tsx`, rules in `journey.ts`, copied from DSA-Web `FileJourney.tsx`, `journeyOf` and `shell.css` `.nfl-j-*`). Sanction unlocks when Login is complete; Disbursement when Sanction is complete (web rules; before, the app allowed a final amount at any time). A tap opens only that section's note under its heading (the six-title strip and the In-principle / Final pills are gone, as in the web). Data stays session-only (D2). CLAUDE.md §6 lists file-journey features as deferred unless the owner adds them: this request is that addition, to be recorded in the roadmap.
- Tabs are 36 x 30 dp (the web's are 34 x 28) with a hit slop, for fingers. Web's tooltips are the accessible names.
- **Edit** is a small icon-only button at the card's top right.
- **Edit form** (and New File Entry) are now stacked, full-width fields (File, Client, Firm, Bank, buttons) instead of the web's sideways-scrolling columns, which were cropped on a phone. Edit shows inside the file's own card with no extra frame. Fields, validation, saving and deleting are unchanged.
- The card's top section follows the reference mock-up: tile with icon and product code side by side, company, firm with the status pill at the right, bank with source at the right.

## Change 2026-11-29 (3): summary cards, no filters (owner request)

- **Record = the reference card only** (tile with folder icon and product code, company, status pill with a dot, "Firm: x", bank, "Source: y"). Tapping it opens its details in the same card (file, client, GSTN, reps, firm code, the Edit icon, the journey, notes, edit form); tapping again closes them and any open edit form or note. Several records can be open at once.
- **Search box, Firm and Bank filters removed.** New File Entry stays. The list request still sends `search=''`, `firm_id=All`, `bank_id=All` (API unchanged).
- Font assets added for the notepad work: `assets/fonts/Kalam-Regular.ttf`, `Kalam-Bold.ttf` and `OFL.txt` (SIL OFL, from Google Fonts) and `expo-font` in package.json (owner approved 2026-11-29). Not used yet.

### Finding: the live web is ahead of the DSA-Web working copy (notepad)
The deployed web (https://dsa.143.244.131.15.nip.io/) differs from `DSA-Web/src` in this checkout:
- **Sanction** has ONE journey tab ("Status", list-checks icon), not two; its note is a **Sanction status table** (radio rows: In-Principle Sanction and Final Sanction with an amount and "Upload letter"; Lost - Bank rejected / Client cancelled / Dropped and On hold with a Reason). The mobile journey built earlier follows the old copy (two tabs) and must change.
- **Disbursement** note: a "Disbursement Summary" box (Total Sanctioned, Total Disbursed, Pending), a hatched pie ("Not / Partially / Fully Disbursed"), and a Date / Amount / Invoice records table (owner: no Invoice column on mobile).
- The notepad is drawn in Kalam handwriting, navy ink (#1e3a8a), double navy margin lines, navy ruled lines, black strip with a yellow close button, and a connector stem from the tab.
Re-skinning and rebuilding the notes to match is the next step, waiting for the owner's go-ahead on phases.

## Notepad rebuild to match the live web: phases (owner approved 2026-11-29)

- **Phase 1 (done, awaiting device check): look.** Kalam handwriting (`noteFont.ts`, `NoteText`/`NoteInput`), navy ink (#1e3a8a), black strip with the yellow close button, two navy margin lines, full-width ruled lines, folded corner, heading with the double rule (`NoteHeading`), hand-drawn style tick boxes, the black pointer from the open journey tab to its note. Applies to the Log in sections and the Disbursement note. `expo-asset` was added as the required peer of `expo-font`; fonts load lazily, so a development build made before this change keeps the system font until it is rebuilt.
- **Phase 2 (done, awaiting device check): Disbursement note.** Summary box (Total Sanctioned, Total Disbursed, Pending), hatched pie (Not / Partially / Fully Disbursed; `DisbPie.tsx`, `disbChart`), Date / Amount records table with empty rows and a Total row, "Add Amount"; no Invoice column (owner). Behaviour from the live web: an entry is saved on Enter or when you leave its row (before: on every keystroke), a keystroke past what is left is refused with "Only X is left" (2.2 s), the first entry locks the final sanction amount, delete icon while editing.
- **Phase 3 (done, awaiting device check): Sanction.** One "Status" tab (replaces the two Sanction tabs of the earlier journey, which followed an old copy of the web). Its note is the web's status table (`SanctionStatusPanel.tsx`): one radio of In-Principle Sanction ("+ Add query (n)", listed under Documents > Query, and "Upload letter"), Final Sanction (the final sanction amount, which is the Disbursement note's total and locks after the first disbursement, and "Upload letter"), Lost - Bank rejected / Client cancelled / Dropped and On hold (a Reason). Letters keep only the file name, as on the web. Rules from the live web: Status is unavailable until Login is complete, its dot is green as soon as any status is picked, the Sanction node is green and Disbursement unlocks only when the Final sanction amount is entered (before: in-principle and final both needed). Data stays session-only.
- **Notepad rebuild complete.** Not matched yet: the Documents and query sections' layout (only the look from phase 1), pending a newer DSA-Web copy.
- Not changed in phase 1: the structure of the Documents and query sections (the DSA-Web working copy may be older than the live web there).

## Change 2026-11-29 (4): notes are kept on the server (root-cause fix)

- **Finding.** The deployed web keeps every file's notepad on the server: `GET /api/file-notes?file_ids=a,b` and `PUT /api/file-notes/<fileId>/<key>` with `{ data }`, keys `documents`, `disbursement` (with `sanction`), `sanction`, `queries:<PD|Legal|Valuation|Login|Sanction|Final>`, saved 600 ms after a change and when the page closes. The app (decision D2, copied from an older web that kept notes in memory) neither loaded nor saved them, so it showed an empty notepad (different Login / Sanction / Disbursement state than the web) and lost every change on refresh. The endpoints are not in the older DSA-Web copy beside this project.
- **Fix** (DRY: one API module, one pure mapping, one hook): `src/api/fileNotes.ts` (Zod-validated GET/PUT), `noteSync.ts` (server <-> `NoteData`; a value changed here and not yet saved is kept when the server's is merged; only changed keys are saved), `useFileNotes` in `hooks.ts` (loads for the files on screen, refetches when the app returns to the foreground, saves after 600 ms and when the screen closes or the app goes to the background, retries a failed save at the next change, never writes a file before it has loaded, skips sample files). The screen uses it instead of local state. `activeStage` stays screen-only.
- Supersedes D2 ("note data session-only").
