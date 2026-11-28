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
