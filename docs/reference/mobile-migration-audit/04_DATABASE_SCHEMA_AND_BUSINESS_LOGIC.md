# 04 — Database Schema & Business Logic

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Sources: `server/schema.sql` (358 lines, 26 tables), `server/migrate.ts` (488 lines), `server/db.ts`, services and routes. Tags: **[V]** verified, **[I]** inferred, **[R]** risk, **[U]** unknown.

## 1. Engine configuration [V]

| Setting | Value | Source |
|---|---|---|
| Engine | SQLite via `better-sqlite3` ^11.8.1 (synchronous) | `server/db.ts` |
| File | `<repo>/data/dsa.db` (hard-coded, no env override) | `db.ts:9` |
| Journal mode | `PRAGMA journal_mode = WAL` | `db.ts` |
| Foreign keys | `PRAGMA foreign_keys = ON` (temporarily OFF during `runMigration`, restored in `finally`) | `db.ts`, `migrate.ts` |
| Schema init | `db.exec(schema.sql)` on every boot (`CREATE … IF NOT EXISTS`) | `db.ts` |
| Migrations | `runMigration()` on every boot — imperative, idempotent checks via `PRAGMA table_info` / `sqlite_master`; no `schema_version` table; two full table rebuilds of `files` (status CHECK changes) | `migrate.ts` |
| Backups | manual `npm run backup` (`db.backup()` + `integrity_check`, keep N) — scheduling **[U]** | `scripts/backup_db.ts` |

## 2. Entity-relationship overview

```mermaid
erDiagram
  users ||--o{ files : "created_by / reviewed_by"
  firms ||--o{ files : firm_id
  firms ||--o{ invoices : firm_id
  firms ||--o{ compliance_documents : firm_id
  clients ||--o{ banks : "client_id (cascade)"
  clients ||--o{ files : client_id
  banks ||--o{ files : bank_id
  products ||--o{ files : product_id
  sales_members ||--o{ files : sales_member_id
  files ||--o{ file_banks : "file_id (cascade)"
  files ||--o{ disbursements : "file_id (cascade)"
  files ||--o{ invoices : file_id
  invoices ||--|| accounts_ledger : "invoice_id UNIQUE (cascade)"
  invoices ||--o{ invoice_credits : "cascade"
  invoices ||--o{ invoice_commissions : "cascade"
  invoice_commissions ||--o{ commission_payments : "cascade"
  commission_recipients ||--o{ invoice_commissions : "SET NULL"
  receiving_bank_accounts ||--o{ accounts_ledger : "taxable/gst/tds bank"
  receiving_bank_accounts ||--o{ invoice_credits : bank_account_id
  receiving_bank_accounts ||--o| banking_accounts : receiving_account_id
  voucher_types ||--o{ accounts_ledger : voucher_id
  banking_accounts ||--o{ banking_transactions : "cascade"
  banking_accounts ||--o{ banking_pending_statements : "cascade"
  ledger_nodes ||--o{ ledger_nodes : "parent (cascade)"
  ledger_nodes ||--o{ banking_transactions : "ledger_head_id SET NULL"
  banking_transactions ||--o{ invoice_credits : "bank_txn_id SET NULL"
```

## 3. Tables

| Table | Purpose | Key columns / constraints | Indexes |
|---|---|---|---|
| `users` | people records (no credentials) | `email UNIQUE`, `role CHECK IN ('Superadmin','Team')`, `is_active` | — |
| `firms` | the DSA's legal entities (issuer of invoices) | `gstin`, `state`, `state_code`, `address`, firm bank fields (added by migration) | — |
| `receiving_bank_accounts` | list behind "Amount Credited › Bank" | `account_name, bank_name, account_number, ifsc` | — |
| `voucher_types` | ledger voucher kinds | `voucher_name UNIQUE` | — |
| `tax_rates` | SAC → GST % | `sac_code UNIQUE`, `gst_rate REAL` | — |
| `clients` | borrower companies | `company_name, gst_no, client_name, client_email, client_phone` (no uniqueness) | — |
| `banks` | lender banks **per client** (`client_id` FK cascade) | `bank_name, bank_gst_no` | — |
| `products` | loan products | `name UNIQUE`, `acronym` | — |
| `sales_members` | office sales staff | `name UNIQUE` | — |
| `files` | loan files (PK text `YY-XXX-NNN`) | FKs to client/bank/product/sales member/users/firm; `sanction_loan_amount REAL`; `status CHECK` (13 values); `reviewed_*` | `idx_files_status`, `_client`, `_firm`, `_created` |
| `file_banks` | multi-bank allocation per file | `bank_id, bank_manager_name, sanction_loan_amount` | `idx_file_banks_file` |
| `disbursements` | tranches | `disbursement_amount REAL`, `disbursement_date TEXT` | `idx_disbursements_file` |
| `invoices` | tax invoices (PK UUID) | `invoice_number UNIQUE`; `amount, cgst/sgst/igst rate+amount, total_amount REAL`; 9 `*_snapshot` text columns; `reverse_charge`; `tds_rate` (migration, default 2) | `idx_invoices_file`, `_firm_period(firm_id,year,month)`, `_created` |
| `accounts_ledger` | per-invoice collection ledger (1:1) | taxable/GST/TDS sections (date, amount, bank, status); `tds_section` default `194J`; `tds_status` **and** `tds_recovery_status CHECK IN (Pending, Recovered, Claimed in Return, Written Off)` | `idx_accounts_invoice` |
| `invoice_credits` | payments received per invoice | `amount_paise INTEGER CHECK > 0`, `credit_date`, `bank_account_id`, `ref_code`, `bank_txn_id` (migration) | `_invoice`, `_txn` |
| `banking_account_holders` | holder name list | `name UNIQUE` | by name |
| `banking_accounts` | statement-tracked bank accounts | `account_type CHECK IN ('CA','Saving')`, `UNIQUE(account_number, ifsc_code)`, `monthly_statuses` JSON, `ref_letter UNIQUE`, `receiving_account_id` | by account no |
| `ledger_nodes` | ledger-head tree (folder/head, unlimited depth) | `parent_id` self-FK cascade, `pl_category` (expense/income/exclude, master folders) | `_parent` |
| `banking_transactions` | imported statement lines | amounts in **integer paise**, `balance_paise`, `remarks`, `ledger_head_id`, `invoice_number`, `ref_code UNIQUE INDEX` | `(account_id, date)`, match index, `ledger`, `ref_code` unique |
| `banking_ref_counters` | per-prefix serials for ref codes | `prefix PK`, `last_seq` | — |
| `banking_pending_statements` | upload blocked by a continuity gap | `extracted_json`, `gap_details_json`, `status CHECK` | — |
| `compliance_documents` | TDS/GST/Income-tax PDFs | `category CHECK`, `UNIQUE(firm_id,fy,category,document_type,period,seq)`, `storage_path`, `verified*` | `_scope` |
| `audit_log` | append-only actions | `user_id, action, entity, entity_id, detail JSON` | `_created` |
| `commission_recipients` | sub-commission payees | `name, pan, gst_no` | — |
| `invoice_commissions` | sub-commission rows per invoice | `commission_pct, include_tds, tds_section CHECK IN ('194C','194J')`, `amount_paid_paise`, legacy single-payment fields, `file_path/file_name` | `_invoice` |
| `commission_payments` | payment entries per commission row | `amount_paise, payment_mode, bank_account_id, remark` | `_commission` |

**Where the schema lives:** `schema.sql` is *not* the full truth — columns added in `migrate.ts` (e.g. `invoices.tds_rate`, `invoices.reverse_charge`, `banking_accounts.ref_letter/receiving_account_id`, `banking_transactions.ref_code`, `invoice_credits.ref_code/bank_txn_id`, firm bank fields, `clients.client_phone`) exist only after migration. A fresh DB therefore needs **both** files.

## 4. Data-integrity mechanisms [V]

- Foreign keys with explicit cascade/set-null behaviour (see ER diagram).
- `CHECK` constraints on roles, statuses, account types, credit amount > 0, TDS sections.
- `UNIQUE`: invoice number, ref codes, ref letters, bank account (number+IFSC), ledger 1:1 per invoice, compliance slot.
- Transactions around every multi-statement write (file create/update/delete, disbursement insert, invoice+ledger insert, credit link/unlink, settings bank edit, statement import).
- Snapshot columns on invoices; files with invoices cannot be deleted (409).
- Parameterised queries throughout.

Gaps **[R]**: no optimistic locking/version columns (last write wins on `PUT`); `files.status` CHECK vs accepted values mismatch (`'In Progress'`, `'Eligible'`); two overlapping TDS status columns in `accounts_ledger`; money in `REAL` for invoices/ledger/disbursements; `disbursement_date` is free text; dates in `invoices` derived via `new Date(string)` (server-local timezone).

## 5. Business logic inventory

"Where" = authoritative implementation. **Must stay in backend** = mobile must call, never re-implement.

| Domain | Rule (as implemented) | Where | Centralised? | Mobile |
|---|---|---|---|---|
| **Clients** | find-or-create by `LOWER(company_name)` on file create; an existing client's GST/name/email/phone are **overwritten**; `PUT /files/:id` edits the shared client row; blank GST → `URP`; blank email → generated `@vinayakassociates.in` address | `routes/files.ts` | Yes (server) | Must stay in backend |
| **Files / loans** | ID `YY-XXX-NNN` (year, 3-char product code, per-product running number; legacy `YYXXXNNN` read for max); one file per bank when multiple banks; status set (12 + 2 extra literals); `Disburse` requires Σ sanction > 0 | `files.ts` (`generateNextFileIds`, `formatProductCode`) | Yes | Must stay; mobile may *preview* via `GET /files/preview-id` |
| **Approval** | approve → status `Disburse` + reviewer/time/remarks; reject → `Qualification Issue (Rejected by Firm)` | `files.ts` | Yes (but role gate inert) | Backend |
| **Disbursements / tranches** | multiple rows per file; each > 0; Σ(existing+new) ≤ `sanction_loan_amount` (else 400 with remaining amount); append-only; eligible statuses `Disburse/Sanction/Approved` | `disbursements.ts` | Yes | Backend |
| **GST** | `calculateGst`: rate from `tax_rates[sac]`; **intra-state** iff client GSTIN first 2 chars == firm `state_code` → CGST+SGST = rate/2 each; otherwise IGST (blank GSTIN ⇒ inter-state); reverse charge ⇒ all zero; rounding to 2 decimals (`Math.round((n+EPSILON)*100)/100`); client-supplied `gst_type` ignored | `services/taxService.ts` | Yes | **Must not duplicate**; call `POST /tax-rates/calculate` |
| **Invoices** | sequential `INV/<FYstart>-<FYend>/<4-digit>` per **financial year, global across firms** (`firmId` param unused); numeric ordering of the suffix; snapshots; auto-creates ledger row; needs status `Disburse/Sanction/Approved` | `routes/invoices.ts` | Yes | Backend |
| **TDS (receivable side)** | per-invoice `tds_rate` ∈ {2,10} (default 2); ledger `tds_section` default `194J`; `tds_recovery_status` workflow | `invoices.ts`, `accounts.ts`, `schema.sql` | Partly | **Inconsistency**: dashboard uses `tds_section==='194H' ? 10% : 2%` (`dashboard.ts`) |
| **Collections (receipts)** | `invoice_credits` in paise; optional link to a bank credit via ref code (must be a credit txn, not linked elsewhere; mismatch yields a `warning` string) | `invoices.ts`, `refCodeService.ts` | Yes | Backend |
| **Receivable allocation** | order: net Total Value (value − TDS) → TDS shown → GST; statuses red/yellow/green | **`src/utils/receivables.ts` (client)** | **No — client only** | Must be moved/exposed by API, else duplicated in RN |
| **Record status (Accounts)** | pending/complete computed in the UI | **`src/modules/Accounts.tsx#computeRecordStatus` (client)** | **No** | same |
| **Sub-commission** | commission = pct × (Total Value if include-TDS else net of invoice TDS); TDS 194C 2% / 194J 10%; GST 18% when applicable; total = A − B + C | **`src/utils/commission.ts` (client)**; P&L re-derives in SQL (`pnl.ts`) | **Duplicated** (client + SQL) | Must not be re-implemented a third time |
| **Accounts ledger** | taxable/GST/TDS sections; default receiving bank per firm hard-coded (firm 2 → bank 2, else 1) | `accounts.ts` | Yes | Backend |
| **Ledger heads** | folder/head tree; heads only inside folders; unique sibling names; assignment to bank txns | `ledger.ts`, `bankStatementService.ts` | Yes | Backend |
| **Reconciliation** | statement upload: duplicate detection (date+debit+credit+balance), **continuity check** against latest balance (gap → 422 + pending record), ref-code assignment `AGK01`-style (account letter, year letter from 2020, month letter, serial), invoice suggestions (closest amount then date) | `bankStatementService.ts`, `refCodeService.ts`, `invoiceSuggestionService.ts` | Yes | Backend |
| **Reports** | GST report (per invoice collected/partial/pending, sums), TDS report (sums by recovery status); both by firm+year+month | `reports.ts` | Yes | Backend |
| **P&L** | Indian FY monthly: revenue = invoice taxable; other income = net credits on `income` folders; direct costs = sub-commission; opex = net debits on `expense` folders; GST/TDS as memo; uncategorised bank totals | `pnl.ts` | Yes | Backend |
| **Compliance** | FY validation (`src/utils/complianceConfig.ts`, imported by the server), PDF magic-byte check, slot uniqueness, verify/delete rules by role | `complianceService.ts` | Yes | Backend |
| **Statement parsing** | bank-specific PDF parsing in Python | `scripts/parse_bank_statement.py` | Yes | Backend (and desktop-first) |
| **Number to words** | amount-in-words helper for the invoice | `src/utils/numberToWords.ts` (web) and `numberToWordsIndian()` in `server/services/pdfService.ts` (both exist [V]; equivalence not diffed) | Duplicated | Prefer the server-generated PDF; do not add a third copy |

### Logic that must stay centralised in the backend (do NOT duplicate in mobile)
GST/TDS tax computation; invoice numbering; file ID generation; disbursement cap vs sanction; invoice snapshots and PDF generation; statement parsing, duplicate/continuity checks and ref-code allocation; P&L, GST and TDS aggregation; compliance document validation; approval transitions.

### Logic currently in the client that should be moved or exposed before mobile
`computeReceivables` (allocation/status), `computeCommission`, `computeRecordStatus`. Recommendation in [08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md): expose computed fields from the API (additive) so mobile just renders them.

## 6. SQLite suitability for mobile/API workload

**Evidence in the repo:**
- Single Node process, synchronous driver: each query blocks the event loop. Most list endpoints are small; the unbounded ones (`GET /api/invoices`, `/api/accounts` ~45-column 6-table JOIN, `/api/disbursements`, `/api/ledger`) scale linearly with history.
- WAL mode permits concurrent readers with one writer — appropriate for read-heavy dashboards plus occasional writes.
- Writes are short transactions; the longest write path is statement import (batch insert) preceded by Python parsing outside the DB.
- `docs/PRODUCTION_AUDIT.md` states the app targets "a team of a few dozen users" (assertion in docs, **[U]**: no load figures or usage metrics in the repo).

**Assessment:**
- **[I] SQLite remains suitable** for an internal tool where mobile adds the same users on a second client. No code evidence shows contention or capacity limits, so **migration to PostgreSQL is not recommended now**.
- **Conditions to preserve suitability:** run exactly one app instance (the DB file is local; `docs/PRODUCTION_AUDIT.md` §5 says the same); add pagination to unbounded endpoints; keep long work (Python parsing) out of write transactions; schedule backups and copy `data/backups/` **and `uploads/`** off the server; fix cwd-relative paths.
- **Revisit triggers (state in advance):** need for multiple API instances/HA; measured p95 latency regressions after pagination; write contention under concurrent uploads; a requirement for server-side push fan-out workers sharing the DB.
- **Mobile-specific risks:** retrying clients can create duplicates (no idempotency keys); no optimistic concurrency, so a phone and a desktop editing the same file will silently overwrite each other.

## 7. Items not fully audited
- Full contents of `migrate.ts` steps 1–7 (product/status/firm bootstrap); only structure and the destructive-behaviour guards were reviewed.
- `bankListService.ts` and `invoiceSuggestionService.ts` bodies.
- Actual production data volumes.
