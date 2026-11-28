# MOD-BNK — Banking — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

Second of the three modules built together. Sources: DSA-Web `Banking.tsx`, `BankingTransactions.tsx`, `LedgerHeadPanel.tsx`, `InvoiceSearchSelect.tsx`, `server/routes/banking.ts`, `server/routes/ledger.ts`, `services/bankStatementService.ts`, `services/invoiceSuggestionService.ts`.

## Web behaviour

**Banking dashboard**: Year select (two years back to next year), Refresh, Add Bank, and Upload Statement (only while an account row is selected). Holder tabs (All + each holder, with counts). A table of accounts: bank and branch, account type badge, account number and IFSC, holder (All only), then twelve month cells. A month cell is tinted and shows a tick and progress bar: Complete (green), Partial (red mark, partial bar), Fully incomplete (red outline), not uploaded (grey), future (blank). Tapping a month opens that month's transactions.

**Add Bank** (six fields): bank (list of banks or Other), branch, type (Current / Saving), IFSC, account number, holder (saved holders or "+ Add Account Holder"). The web's checks and messages are kept.

**Upload Bank Statement**: choose a PDF, "Upload & Process". The server reads the PDF. Outcomes: imported (months updated, See Transactions), duplicates found (skip duplicates and upload), all duplicates, or a balance gap (blocked, held in pending).

**Transactions** of an account and month: month select, four tiles (count, debits, credits, latest balance), and a table with Ref Code, Date, Particulars, Debit, Credit, Balance, **Ledger Head** (opens the Ledger Heads panel), **Invoice Number** (searchable; a credit shows the server's ranked suggestions) and **Remarks** (autosaves while typing). Rows are green when a remark exists, red when not.

**Ledger Heads panel**: a tree of master folders, folders and heads with search; pick a head, or create, rename and delete folders and heads.

## Backend (no change needed)

`/api/banking/{accounts, account-holders, accounts/:id/upload-statement, accounts/:id/transactions, transactions/:id/{remarks, ledger-head, invoice, invoice-suggestions}}` and `/api/ledger`. Statement upload answers 409 (duplicates) and 422 (gap) with a body; the app turns those into dialogs.

## Decisions and conflicts for the owner

1. **Transaction totals are summed in the client** (debits, credits, latest balance), as in the web; the server sends no totals. CLAUDE.md section 7 says the client does not aggregate; the web logic is copied and tested, and the conflict is flagged here (as for P&L).
2. **Month status and progress are server values** (the app only draws them).
3. **Statement upload** uses the shared picker (PDF, 15 MB) and a 120 s time limit (the server parses the PDF). It reads the real statement only on the server; the app cannot check parsing. **Not verified with a real statement.**
4. **The pending-statement endpoints** (`GET`/`DELETE .../pending-statement`) are not used by the web screens, so they are not built.
5. **Remarks input**: in the web a remark cell turns read-only after the first typed character (the saved text replaces the input). The app keeps the input open until focus leaves it, so typing is not interrupted. Saving is the same (600 ms after typing, and on blur or submit), and the failure mark is also shown when the cell has turned read-only.
6. The Ledger Heads panel and the invoice search are bottom sheets instead of a right-hand panel and a dropdown; same data and actions. The bank list in Add Bank is one list (the web groups it).
7. Writes go to the live server (rename and delete of ledger heads affect real transactions' labels).

## Build (DRY)

`src/api/{banking,ledger}.ts`, `src/features/banking/{logic,ledgerTree,hooks,BankingScreen,UploadStatementSheet,TransactionsScreen,LedgerHeadSheet,InvoicePickerSheet}`; shared `ScrollTable`, `SelectField`, `TextField`, `SearchBox`, `AlertBar`, `Sheet`, `StateView`, `pickPdf`. More entry; routes `more/banking` and `more/banking-transactions` (params `accountId`, `ym`).

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Dashboard wording, holder tabs with counts, account rows, month cells (tint, tick, progress, future), holder column rule | automated |
| Row select shows Upload Statement; month tap opens that month's transactions | automated |
| Add Bank: checks and messages in the web order, server message for a duplicate, Other bank, add holder | automated |
| Statement upload: input, success and See Transactions, duplicates then skip, all duplicates, gap, server message | automated |
| Transactions: header, tiles, rows, month change and empty month | automated |
| Remarks: debounce save, save on submit, edit through the pencil, saved and failure marks | automated |
| Ledger head: assign, remove, search, create, rename, delete with the web wording and cancel, server message | automated |
| Invoice number: ranked suggestions for a credit, all invoices for a debit, link, remove, server message | automated |
| 5xx generic message with retry; More entry opens the screen | automated |
| Real statement parsing, pickers, keyboard behaviour in the sheets, visual match | **Owner only, Not verified** |
