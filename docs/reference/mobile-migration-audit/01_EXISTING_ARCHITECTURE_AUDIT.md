# 01 — Existing Architecture Audit

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Evidence tags: **[V]** verified in code, **[I]** inferred, **[R]** risk, **[Rec]** recommendation, **[U]** unknown / requires verification.
> Audited commit: `599ee90` (branch `main`). Nothing in the application was modified for this audit.

## 1. Repository shape [V]

Single repository, single `package.json` (`dsa-management-software`, ESM, `"type": "module"`). 154 tracked files. Frontend and backend live side by side and share TypeScript sources.

| Path | Role |
|---|---|
| `server/` | Express API, SQLite access, services, schema, migrations, seed |
| `server/app.ts` | Builds the Express app (middleware, router mounting, static serving, error handler) |
| `server/index.ts` | Process entry: `app.listen(PORT \|\| 5001)` |
| `server/db.ts` | Opens `data/dsa.db`, sets pragmas, runs `schema.sql`, then `runMigration()` |
| `server/schema.sql` | 26 `CREATE TABLE IF NOT EXISTS` statements + indexes |
| `server/migrate.ts` | Idempotent boot-time migrations (ALTERs, table rebuilds, data back-fills) |
| `server/routes/*.ts` | 16 routers (one per feature) — see [02](02_BACKEND_API_INVENTORY.md) |
| `server/services/*.ts` | `taxService`, `pdfService`, `bankStatementService`, `bankListService`, `refCodeService`, `invoiceSuggestionService`, `complianceService` |
| `server/middleware/authMiddleware.ts` | Pseudo-auth (see [03](03_AUTHENTICATION_SECURITY_AUDIT.md)) |
| `server/audit.ts` | `audit()` append-only log helper |
| `src/` | React 18 + TypeScript SPA (Vite) |
| `src/App.tsx`, `src/main.tsx` | SPA entry, shell, module switch |
| `src/modules/` | 24 feature screen files (≈14,900 lines of TSX; largest: `NewFileLoggedIn.tsx` 2,389 lines, `FileLoggedIn.tsx` 2,005) |
| `src/components/`, `src/keyboard/`, `src/context/`, `src/api/`, `src/utils/`, `src/types/`, `src/styles/` | Shared UI, keyboard layer, auth context, fetch wrapper, helpers, types, CSS |
| `scripts/` | `backup_db.ts`, `seed_demo.ts`, `seed_bank_from_invoices.ts`, `sync_banks.ts`, `parse_bank_statement.py`, `seed_realistic_data.py` |
| `tests/` | 14 `tsx`-run test files, aggregated by `tests/runAll.ts` |
| `docs/PRODUCTION_AUDIT.md` | Earlier audit — **partly stale** (describes login that no longer exists) |
| `ui_design_system_source_of_truth.md` | Design-system specification (see [05](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md)) |
| `banking statements/*.pdf`, `Mavin Credit Invoice Format 1_Standard.xlsx`, `vinayak associates logo.png` | Sample/real documents committed to git — **[R]** see [10](10_RISKS_GAPS_AND_DECISIONS.md) R-03 |

Not present [V]: `Dockerfile`, `docker-compose`, nginx/Caddy config, PM2/systemd files, `.github/` workflows, `requirements.txt`. See [09](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md).

## 2. Runtime architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>src/main.tsx → App.tsx"]
  end
  subgraph "Node process (one)"
    EX["Express app<br/>server/app.ts"]
    MW["compression · security headers<br/>express.json(1mb) · authMiddleware"]
    RT["16 routers /api/*"]
    SV["services: tax · pdf · bank statement<br/>ref codes · compliance · suggestions"]
    ST["express.static(dist/)<br/>SPA fallback"]
  end
  DB[("SQLite data/dsa.db<br/>better-sqlite3 · WAL · FK ON")]
  FS[("uploads/<br/>temp · commission-invoices · compliance")]
  PY["python parse_bank_statement.py<br/>pdfplumber / PyMuPDF"]
  SPA -- "fetch /api/*" --> EX
  SPA -- "GET /, assets" --> ST
  EX --> MW --> RT --> SV
  RT --> DB
  SV --> DB
  RT --> FS
  SV -- "child_process.spawn" --> PY
```

Facts behind the diagram [V]:
- One process serves both API and static frontend: `app.use(express.static(distPath…))` and a `app.get('*')` SPA fallback in `server/app.ts`.
- In dev, Vite (`vite.config.ts`, port 3000) proxies `/api` → `http://localhost:${PORT||5001}`.
- The DB path is hard-coded in `server/db.ts` (`<repo>/data/dsa.db`); there is no env override.
- Uploads and assets resolve via `process.cwd()` (`routes/banking.ts`, `routes/commissions.ts`, `services/complianceService.ts`, `routes/invoices.ts` logo route → `server/assets`), so the server must be started from the repo root **[R]**.
- Bank statement parsing shells out to Python: `services/bankStatementService.ts` → `spawn(PYTHON_PATH || python/python3, [scripts/parse_bank_statement.py, file, …])`. No timeout option was found on the spawn call.

## 3. Backend architecture [V]

Pattern: **thin route handlers with inline SQL** (better-sqlite3 prepared statements, synchronous). A service layer exists only for cross-cutting/complex logic. There is no repository/DAO layer, no controller layer, no DI.

```mermaid
flowchart TB
  A["app.ts"] --> M1["authMiddleware (all /api)"]
  M1 --> R1["/api/files → routes/files.ts"]
  M1 --> R2["/api/invoices → routes/invoices.ts → taxService, pdfService, refCodeService"]
  M1 --> R3["/api/accounts, /api/reports, /api/pnl, /api/dashboard (read-heavy SQL)"]
  M1 --> R4["/api/banking → bankStatementService, bankListService, invoiceSuggestionService"]
  M1 --> R5["/api/commissions, /api/ledger, /api/compliance → complianceService"]
  M1 --> R6["/api/users, /api/settings (requireSuperadmin = no-op)"]
  M1 --> R7["/api/master and /api (alias) → masterData.ts"]
```

| Concern | Implementation | Evidence |
|---|---|---|
| DB access | Module-level singleton `db` imported by every route/service | `server/db.ts` |
| Transactions | `db.transaction(() => …)` for multi-row writes (file create/update/delete, disbursement insert, invoice+ledger insert, credit link, settings bank edit) | `routes/files.ts`, `disbursements.ts`, `invoices.ts`, `settings.ts` |
| Validation | Hand-rolled per handler; no schema library | all routes |
| Error handling | Handler-level `try/catch` returning `{error: err.message}` (500/400); central handler in `app.ts` only catches uncaught/next(err) and masks 5xx in production | `server/app.ts` bottom |
| Security headers | CSP `default-src 'self'…`, `nosniff`, `X-Frame-Options: DENY`, HSTS in production | `server/app.ts` |
| CORS | **None.** `cors` is listed in `package.json` but never imported in `server/` | grep of `server/` [V] |
| Compression | `compression()` | `server/app.ts` |
| Body limits | JSON 1 MB; multer 15 MB (statements, compliance), 10 MB (commission files) | `app.ts`, `banking.ts`, `compliance.ts`, `commissions.ts` |
| Logging | `console.log/error` only; no request log | grep |
| Env loading | `dotenv` is a dependency but **never imported**; `.env` is not auto-loaded **[R]** | grep of `server/ scripts/ src/ tests/` |

Route mounting quirk [V]: `app.use('/api/master', masterDataRouter)` **and** `app.use('/api', masterDataRouter)`; the web client uses the un-prefixed form (`/api/products`, `/api/firms`, …).

## 4. Database access patterns [V]

- Synchronous `better-sqlite3`; every query blocks the event loop for its duration. Prepared statements are created inline per request (no caching) except `refCodeService` (`stmts()` lazily prepared).
- Money columns: `REAL` rupees in `files`, `disbursements`, `invoices`, `accounts_ledger`; **integer paise** in `banking_transactions`, `invoice_credits`, `invoice_commissions`, `commission_payments`. Routes convert paise→rupees in JSON (`amount_paise / 100`).
- See [04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) for the full schema.

## 5. Frontend architecture [V]

```mermaid
flowchart TB
  M["main.tsx: AuthProvider → App"] --> KP["KeyboardProvider (shortcuts, Ctrl/Cmd+K palette)"]
  KP --> SH["AppShell: Sidebar · TopBar · &lt;main&gt;"]
  SH -->|"useState(activeModule)"| SW{"renderModule()"}
  SW --> D["NewDashboard<br/>(File Logged-in | Accounts tabs)"]
  SW --> T["Telecalling (client-only)"]
  SW --> I["Invoices → CreateInvoices | InvoiceViewer → InvoiceRemarks → SubCommission"]
  SW --> G["GSTReport · TDSReport"]
  SW --> B["Banking → BankingTransactions"]
  SW --> C["Compliance · PnLStatement"]
  SW --> U["Users · Settings (Superadmin gate in UI)"]
```

- **Routing:** no router library. `App.tsx` stores the active module in `useState`, seeded once from `window.location.pathname` substring checks (`includes('gst')`, …). Navigation never calls `history.pushState` — URLs do not change, there are no deep links **[V]**.
- **State:** component-local `useState`; one React context (`AuthContext`). No Redux/Zustand/React Query.
- **API client:** `src/api/client.ts` — `apiRequest<T>()` wrapper over `fetch`, JSON only, 5-minute in-memory cache for a hard-coded list of master-data GETs (`/api/products`, `/api/banks`, `/api/firms`, `/api/users/sales-team`, `/api/accounts/receiving-banks`, `/api/voucher-types`); cache cleared on any non-GET. Two of those cached paths (`/api/users/sales-team`, `/api/accounts/receiving-banks`) **do not exist** server-side [V: no such route]. `openAuthenticatedFile()` fetches a blob and opens it in a new tab. No auth header is ever set.
- **Orphaned code** [V by grep — no importer found]: `modules/Disbursements.tsx` (the only caller of `/api/disbursements`), `modules/FileApprove.tsx`, `modules/FileLoggedIn.tsx` (legacy, superseded by `NewFileLoggedIn.tsx`). `NavigationModule` type in `Sidebar.tsx` still lists them.
- **Client-only data** [V]: in `NewFileLoggedIn.tsx` the file "journey" data (`stageQueries`, `docsByFile`, `disbByFile`, `stageStatus`, sticky notes) is held in `useState` and is **not sent to any API** (no `apiRequest` call in `NewFileLoggedIn.tsx`, `DisbursementPad.tsx`, `StageQueries.tsx`, `DocumentCollection.tsx` touches these). A comment in the code says "visual only for now". `Telecalling.tsx` imports Excel/CSV with `xlsx` entirely in the browser; there is no telecalling API. → [10](10_RISKS_GAPS_AND_DECISIONS.md) R-06.

## 6. Configuration & environment variables

| Variable | Used in | Purpose | Documented in `.env.example` |
|---|---|---|---|
| `NODE_ENV` | `app.ts` (HSTS, error masking), `scripts/seed_demo.ts` | production switches | yes |
| `PORT` | `server/index.ts`, `vite.config.ts` | listen port (default 5001) | yes |
| `TRUST_PROXY` | `app.ts` | Express `trust proxy` | yes |
| `BACKUP_DIR`, `BACKUP_KEEP` | `scripts/backup_db.ts` | backup location / retention (default `data/backups`, 14) | yes |
| `PYTHON_PATH` | `services/bankStatementService.ts` | Python executable | **no** |

No secrets are read by the application today (no session secret, no JWT key) [V]. `docs/PRODUCTION_AUDIT.md` mentions `SESSION_SECRET` / `DSA_ADMIN_PASSWORD` / `npm run reset-password`; none exist in the current code or `package.json` **[V stale doc]**.

## 7. Build & dev workflow [V]

| Script | Command | Notes |
|---|---|---|
| `npm run dev` | `concurrently` server (`tsx watch server/index.ts`) + `vite` | |
| `npm run build` | `tsc && vite build` | `tsc` type-checks both `src/` and (via `tsconfig.json`) shared files |
| `npm start` | `tsx server/index.ts` | production runs TypeScript through `tsx` — no compiled server build **[I]** |
| `npm test` | `tsx tests/runAll.ts` | imports `server/db.js` (→ `data/dsa.db`) and calls `runSeed()` → tests run against the dev database **[V]** |
| `npm run backup` | `tsx scripts/backup_db.ts` | online backup + `integrity_check`; `uploads/` not included |
| `seed`, `seed:demo`, `sync-banks`, `seed-bank-data` | scripts | |

Vite `manualChunks`: `vendor` (react), `xlsx`, `icons`.

The server imports from the frontend tree: `server/routes/compliance.ts` imports `isValidFy` from `../../src/utils/complianceConfig.js` **[V]**. This is the only server→`src` dependency found and a hint of how shared code could be structured (see [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §3).

## 8. External dependencies & integrations

| Dependency | Use | Notes |
|---|---|---|
| `better-sqlite3` ^11.8.1 | DB | native module — needs build toolchain/prebuilds on server |
| `express` ^4.21.2, `compression`, `multer` ^2.5.0 | HTTP, uploads | |
| `pdfkit` ^0.16.0 | Invoice PDFs (`services/pdfService.ts`) | |
| `xlsx` ^0.18.5 | Browser-side Excel import/export (`Telecalling`, `GSTReport`, `TDSReport`, `PnLStatement`) | `docs/PRODUCTION_AUDIT.md` reports known advisories **[U: not re-verified]** |
| `pdfjs-dist` ^4.10.38, `src/components/PdfPages.tsx` | In-browser PDF rendering | web-only |
| `lucide-react` | Icons | web-only |
| Python + `pdfplumber`, `pymupdf` | Statement parsing | **no pinned requirements file** **[R]** |
| `cors`, `dotenv` | declared, unused | **[V]** |

There are **no outbound third-party integrations** (no SMS/email/WhatsApp/payment/GST-portal/push services) found in `server/` [V].

## 9. Architectural patterns worth preserving or noting

- Invoices store **immutable snapshots** of firm/client/bank/product names at issue time (`*_snapshot` columns) — preserve; mobile must never rebuild invoice text from live master data.
- Centralised GST computation in `services/taxService.ts` (`calculateGst`) — mobile must call `POST /api/tax-rates/calculate`, not reimplement.
- Bank transactions carry unique short **ref codes** (`services/refCodeService.ts`) that link receipts to invoices.
- Business logic **leaks into the client** in `src/utils/receivables.ts`, `src/utils/commission.ts`, `Accounts.tsx#computeRecordStatus` — see [04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) §5 and [08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md).

## 10. Areas not fully audited

- Line-by-line reading of every UI module body (largest: `NewFileLoggedIn.tsx`, `FileLoggedIn.tsx`, `Banking.tsx`, `CreateInvoices.tsx`) — screens were audited via API usage, imports and structure, not pixel-level behaviour.
- `server/services/bankStatementService.ts` parsing internals and `scripts/parse_bank_statement.py` (bank-specific parsing rules).
- `pdfService.ts` page layout details.
- Actual production topology (reverse proxy, TLS, process manager, backups) — not in the repo.
