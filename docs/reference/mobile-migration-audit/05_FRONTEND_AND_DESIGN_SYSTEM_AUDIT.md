# 05 — Frontend & Design System Audit

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Sources: `src/**`, `src/styles/*.css`, `ui_design_system_source_of_truth.md` (1,000+ lines, §1–§19+). Tags: **[V]** verified, **[I]** inferred, **[U]** unknown.
> Scope note: screens were audited from structure, imports, API calls and the design spec; the bodies of the five largest modules were not read line by line.

## 1. Navigation structure [V]

`src/components/Sidebar.tsx` defines `NavigationModule` and two nav groups:

| Group | Item | Module component | Notes |
|---|---|---|---|
| Main | Dashboard | `NewDashboard` | tabs: **File Logged-in** (`NewFileLoggedIn`) and **Accounts** (`Accounts`) |
| Main | Telecalling | `Telecalling` | client-only Excel/CSV import; no API |
| Main | Invoices | `Invoices` | tabs: Create New Invoice (`CreateInvoices`) / View Invoices (`InvoiceViewer`) |
| Main | GST | `GSTReport` | firm + month + year |
| Main | TDS | `TDSReport` | firm + month + year |
| Main | Banking | `Banking` → `BankingTransactions` | accounts, month-wise statements |
| Main | Compliance | `Compliance` | PDF repository by firm/FY/category |
| Main | P&L | `PnLStatement` | FY monthly statement |
| Bottom (Superadmin) | Users | `Users` | |
| Bottom (Superadmin) | Settings | `Settings` | bank list |

- No router: module state in `useState`; initial module from URL substring (`App.tsx#getInitialState`); **no URL updates, no deep links**.
- Keyboard-first layer (`src/keyboard/*`): `g`+letter module jumps, `Ctrl/Cmd+K` command palette, shortcut help, roving focus. **Desktop-only; not portable to mobile.**
- Mobile menu: `isMobileMenuOpen` toggles the sidebar below 1024 px (`TopBar` hamburger).

## 2. Screens and workflows

| Screen (file) | Lines | Primary workflow | APIs used |
|---|---|---|---|
| `NewDashboard.tsx` | 243 | Tab switch; global record search (palette) | `/api/files`, `/api/accounts` |
| `NewFileLoggedIn.tsx` | 2,389 | File list (search/filter/page), inline create (multi-bank, new product/sales member), edit, delete, "file journey" notes: Login/PD/Legal/Valuation/Sanction queries, document collection, disbursement pad | `/api/files*`, `/api/products`, `/api/sales-members`, `/api/banks`, `/api/firms`, `preview-id` |
| `Accounts.tsx` | 509 | Invoice-wise collection ledger, status computed client-side, expands to `InvoiceRemarks` | `/api/accounts`, `/api/firms` |
| `Invoices.tsx` → `CreateInvoices.tsx` (1,248) | | Lookup file → enter loan a/c, MCF no., SAC, amount → live GST preview → save → PDF | `/api/firms`, `/api/tax-rates`, `/api/tax-rates/calculate`, `/api/invoices*` |
| `InvoiceViewer.tsx` | 212 | List, open PDF | `/api/invoices`, `/:id/pdf` |
| `InvoiceRemarks.tsx` | 263 | Amount credited rows, TDS rate toggle, ref-code link, receivable allocation | `/api/invoices/:id/remarks\|credits`, `/api/receiving-accounts` |
| `SubCommission.tsx` | 503 | Per-invoice commission rows, recipients, payments, file attach | `/api/commissions/*` |
| `GSTReport.tsx` / `TDSReport.tsx` | 283 / 269 | Filter → table + summary; Excel export (`xlsx`) | `/api/reports/*` |
| `Banking.tsx` | 1,362 | Account cards by holder tabs, add account, month grid with progress, statement upload (drag/drop, gap/duplicate dialogs) | `/api/banking/*` |
| `BankingTransactions.tsx` | 584 | Month-wise transactions, remarks, ledger head (tree panel), invoice link/suggestions | `/api/banking/transactions/*` |
| `Compliance.tsx` | 410 | Firm/FY/category slots, upload PDF, verify, delete, view | `/api/compliance/*` |
| `PnLStatement.tsx` | 316 | FY statement, folder categorisation | `/api/pnl*` |
| `Users.tsx` / `Settings.tsx` | 467 / 283 | User CRUD; bank list CRUD | `/api/users*`, `/api/settings/banks*` |
| `Telecalling.tsx` | 1,247 | Upload leads, call queue UI | none (client only) |
| `Disbursements.tsx`, `FileApprove.tsx`, `FileLoggedIn.tsx` | 1,131 / 380 / 2,005 | **Orphaned legacy screens** (no importer found) | `/api/disbursements*`, `/api/files/eligible` |

Client-only (non-persisted) data inside the file journey: queries per stage, document-collection checklist, disbursement pad, note status colours — all `useState` in `NewFileLoggedIn.tsx` (lines ~321–415). Code comments call this "visual only for now". **[V]**

## 3. Forms, validations, tables, dialogs

- **Forms:** uncontrolled/controlled mixes; hand-rolled validation mirrored from server rules (e.g. IFSC regex, PAN regex, positive amounts). Shared inputs: `Input`, `Select`, `DateInput`, `Dropdown`, `FileAutocompleteInput`, `ProductSelect`, `RecipientNameInput`, `InvoiceSearchSelect`. No form library or schema validation.
- **Tables:** dense, horizontally rich tables for files, invoices, accounts, transactions, reports (spec §11, "Table responsiveness" §11.8). `Pagination.tsx` component used with `/api/files`.
- **Modals/dialogs:** `Modal.tsx` + `useDialogFocus` (focus trap); confirm dialogs for delete/status; side panels (`LedgerHeadPanel.tsx`).
- **PDF viewing:** `PdfPages.tsx` (pdf.js) and `openAuthenticatedFile()` (blob → new tab).
- **Excel:** `xlsx` for import (Telecalling) and export (GST/TDS/P&L).

## 4. Responsive behaviour [V]

Media queries in CSS: `components.css` (≤1023, ≤767), `shell.css` (≤1023, ≤767, ≤900, ≤1100, ≤1300). Spec §18 defines Desktop ≥1024, Tablet 768–1023, Mobile <768 (sidebar collapses to overlay, tables scroll/stack). Many screens are authored desktop-first with long fixed-width tables; **mobile web quality is unverified** **[U]** (no mobile screenshots audited; `screenshots/` folder exists but was not evaluated).

## 5. Design system — source of truth

Authoritative file: `ui_design_system_source_of_truth.md` ("Product UI Design System — Source of Truth"); implemented in `src/styles/tokens.css` (104 lines), `reset.css`, `components.css` (467), `shell.css` (3,722 — module-specific styles, many `nfl-*`/`rm-*` rules outside the token discipline).

### 5.1 Principles (spec §2) [V]
Quiet professional UI; clear hierarchy; dense but readable; consistent geometry; subtle affordances; functional (sparing) colour; scannability. Aesthetic: neutral greyscale, thin borders, minimal shadow.

### 5.2 Tokens (`src/styles/tokens.css`) [V]

| Group | Tokens |
|---|---|
| Surfaces | canvas `#F5F5F5`, surface `#FFFFFF`, subtle `#F8F8F8`, muted `#F1F1F1`, hover `#F5F5F5`, selected `#EEEEEE` |
| Text | primary `#191919`, secondary `#666666`, tertiary `#858585`, disabled `#A3A3A3`, inverse `#FFFFFF` |
| Borders | `#E8E8E8`, strong `#DADADA`, focus `#777777` |
| Actions | primary `#202020` (hover `#353535`), secondary `#FFFFFF` (hover `#F4F4F4`) |
| Semantic | success `#238B57`/bg `#E8F5EC`; warning `#B77A13`/`#FFF4D9`; danger `#C83C42`/`#FCEBEC`; info `#3978B8`/`#EAF2FB` |
| Focus ring | `rgba(55,55,55,.24)` |
| Font | Inter → system stack; sizes xs 11, sm 12, md 13, **base 14**, lg 16, xl 20, 2xl 24; weights 400/500/600/700; line-heights 1.2/1.45/1.6 |
| Spacing (4 px base) | 0,4,8,12,16,20,24,32,40,48,64 |
| Radius | xs 4, sm 6, md 9, lg 12, xl 16, pill 999 |
| Elevation | none; subtle `0 1px 2px rgba(0,0,0,.035)`; popover `0 8px 24px rgba(0,0,0,.10)` |
| Controls | heights 30/36/40; icons 14/16/18; avatars 28/32/40 |
| Breakpoints | 640 / 768 / 1024 / 1280 |

### 5.3 Conventions from the spec [V] (section references)
Cards & KPI (§7), toolbars (§8), buttons — primary dark/secondary white/tertiary/destructive (§9), search/filter/form fields/date ranges (§10), tables, row selection, **status badges** (§11.6), pagination (§12), monochrome outline icons from `lucide-react` (§13), interaction states (§14), dropdowns/popovers (§15), dialogs (§16), empty/loading/error/success states (§17), responsive rules (§18), accessibility (§19). Payment-status colours used by the app: red (pending) / yellow (partial) / green (complete) — see `receivables.ts`, banking monthly status pills.

### 5.4 Fidelity of implementation [I]
The token layer is consistent with the spec. `shell.css` (3.7k lines) and inline styles in modules (e.g. fillet SVG colours `#ffffff`, `#e2e8f0` in `NewDashboard.tsx`) bypass tokens in places — mobile should consume the **tokens**, not the module CSS.

## 6. What to carry to mobile vs. leave on web

| Carry over (as design language) | Leave on web |
|---|---|
| Neutral palette + 4 semantic colours; red/yellow/green payment statuses | Keyboard palette, shortcuts, roving focus |
| Inter (or platform system font) with a **larger** base size for touch (web base is 14 px; use ≥16 for inputs) | Sidebar/top-bar shell, tab "fillet" effects |
| 4-px spacing scale; radius scale (9/12 for cards & sheets) | Dense multi-column tables (replace with card lists / detail screens) |
| Lucide icon set (`lucide-react-native`) — same visual language | Hover/focus-ring-driven affordances |
| Status badge semantics, empty/loading/error patterns | Drag-and-drop uploads, pdf.js viewer, `xlsx` export |
| Money/date formatting conventions (`src/utils/dateFormat.ts`, Indian grouping, `₹`) | Modal-heavy flows (use bottom sheets / full-screen routes) |

Touch targets: web control heights are 30/36/40 px; mobile minimums should be 44 pt (iOS) / 48 dp (Android) **[Rec]**.

## 7. Token portability plan [Rec]
Generate a typed `tokens.ts` for React Native from `tokens.css` (single source: the CSS file or the spec). Keep names 1:1 (`colors.textPrimary`, `space[4]`, `radius.md`) so design changes can be diffed. Details in [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §2/§4.

## 8. Not fully audited
- Pixel-level behaviour of `NewFileLoggedIn.tsx`, `FileLoggedIn.tsx`, `Banking.tsx`, `CreateInvoices.tsx`, `Telecalling.tsx`.
- Accessibility implementation vs spec §19 (spec reviewed; implementation not tested).
- Spec §1–§4 prose beyond headings was sampled, not exhaustively re-read.
