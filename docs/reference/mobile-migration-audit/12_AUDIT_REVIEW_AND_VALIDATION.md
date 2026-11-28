# 12 — Audit Review & Validation

> Review of documents 00–11 as a set. Tags: **[V]** re-verified against the repo in this review pass, **[Rec]** recommendation, **[D]** decision needed. Where this document corrects an earlier one, the **later document (12–16) wins**.

## 1. Corrections made to the original audit

| # | Issue found | Where | Resolution |
|---|---|---|---|
| C1 | Handler count stated as "~95"; actual: **85** router handlers + `/api/health` = **86** [V `grep`] | 00, 02 | Text corrected in 00 and 02 |
| C2 | Doc 09 said statement temp-file cleanup on success was unknown; code unlinks temp files on success, failure and cancel [V `bankStatementService.ts` lines 126–324, 411, 523] | 09 §8 | Corrected in 09 |
| C3 | R-09 (status CHECK mismatch) was framed as a possible web bug. The web always sends a status (default `'WIP (Work in Progress)'`, `NewFileLoggedIn.tsx:94,973`) [V]. It is a **mobile contract rule**, not a live defect | 10 R-09, 08 BC-08 | Downgraded: mobile must always send an explicit valid status; BC-08 deferred |
| C4 | Doc 10/00 said the dashboard endpoint uses "a different TDS rule" than the web. Refined [V]: `dashboard.ts:41` and `NewDashboard.tsx:126` **both** use `194H ? 10% : 2%`; they disagree with `invoices.tds_rate` (2/10) + `receivables.ts` and with the DB/commission sections (`194C/194J`; `types/index.ts:218` allows `194J\|194H`). So the inconsistency is **between two web-side rule sets**, with the endpoint matching one of them | 00, 04, 08 BC-07 | Mobile must not use `/api/dashboard/metrics` until the rule owner picks one (deferred) |
| C5 | Doc 06 put **create file / change status** in MVP while 08/10/11 say writes wait for idempotency (BC-05) and concurrency (BC-09); `PUT /api/files/:id` is full-replace and rewrites the shared client row | 06 vs 08/11 | **MVP becomes read-only** (see 14). Writes move to Phase 2 |
| C6 | Doc 06 marked invoice list/detail/PDF MVP but roadmap (11) placed them in Phase 9 | 06 vs 11 | Resequenced in 15: invoice read comes right after the API foundation |
| C7 | Doc 11 Phase 5 depended on BC-07 (dashboard) | 11 | MVP dashboard is composed from `/api/files` pagination counts — no backend change (14) |
| C8 | Doc 07 left alternatives open (Axios vs fetch, Zustand vs Context, MMKV vs AsyncStorage, viewer options) | 07 | Finalised in 13 |
| C9 | Backend change IDs had gaps/odd IDs (`BC-01a`, no `BC-02`) and the backend track listed deferred items (BC-06/08/18) as BT-3 | 08, 11 | Renumbered/re-scoped in 13 §B and 15 |
| C10 | Doc 03/08 never said **how the first credentials are provisioned** (users have no password; `POST /api/users` creates none) | 03, 08 | New required API: admin-set/reset password and first-login flow (13 §B) |
| C11 | Doc 05 described Telecalling as "call queue UI". Verified [V]: `Telecalling.tsx:174` initialises its contacts queue with **dummy records**; client-only | 05, 06 #30 | Telecalling = Deferred (not Phase 2) |
| C12 | `@types/express` ^5 with `express` ^4 [V `package.json`] — not noted | new | Low; irrelevant to mobile, record only |
| C13 | Doc 02 documents shapes in prose; **no recorded sample responses** exist, so Zod schemas can't be written from the audit alone | 02 | Phase 4 task: record fixtures from staging with seeded demo data (15) |
| C14 | Doc 07 `FileSystem.downloadAsync` API surface may differ by Expo SDK version | 07 §8 | Verify against the chosen SDK in Phase 1 (16) |

## 2. Contradictions resolved between documents
- **MVP scope** — 00 ("read-first… basic create file, status") vs 06 vs 11: now single definition in **14**.
- **Dashboard source** — 06 #2 (use `/dashboard/metrics`) vs 04 (inconsistent logic): use pagination counts in MVP (C4, C7).
- **Offline writes** — 07 allowed optional queued low-risk writes later; 10 R-16 forbids until BC-09: **no offline writes in any phase before BC-09** (13).
- **Accounts in MVP** — 06 had Accounts read-only MVP, but display status/allocation needs BC-04 (client-only logic) and `/api/accounts` is unbounded: **Accounts moves to Phase 2** (14). MVP shows per-invoice credits via `/api/invoices/:id/remarks` (server-computed rows).

## 3. Missing analysis now covered
| Gap | Coverage |
|---|---|
| Credential provisioning / password reset | 13 §B (BC-A2) |
| Exact MVP API dependency list | 14 |
| Phase prerequisites vs exit criteria | 15 |
| Dev environment, staging, accounts, Phase 1 acceptance | 16 |
| Response fixtures for Zod | 15 Phase 4 |
| Web impact of enabling auth | 13 §B, 15 Backend track |

## 4. Validation of critical conclusions

| Topic | Conclusion | Status | Basis |
|---|---|---|---|
| Authentication absent | Every request is Superadmin; roles no-op | **Confirmed [V]** | `authMiddleware.ts`, `app.ts:58,63,64`; no scrypt/hmac/bearer/authorization/cookie anywhere (`grep`) |
| Backend reuse feasibility | High for reads; writes need idempotency/concurrency | **Confirmed [V]** | routes read in full; no idempotency code |
| RN compatibility of auth | No cookies/CORS dependence; bearer tokens are straightforward; nothing existing to reuse | **Confirmed** | no CORS middleware, no cookie code |
| API completeness | Sufficient for MVP reads: files (paged), file by id, invoices, invoice PDF/remarks, master data | **Confirmed [V]** | doc 02 + re-listing of handlers |
| Business logic centralisation | GST/numbering/caps/PDF/reconciliation/P&L server-side; receivables, commission, record status client-side | **Confirmed [V]** | `receivables.ts`, `commission.ts`, `Accounts.tsx` |
| Database suitability | Keep SQLite | **Confirmed (no contrary evidence); load figures unknown** | doc 04 §6 |
| File upload/download | Multipart field names `statement`/`file`; limits 15/15/10 MB; invoice PDF is `attachment` | **Confirmed [V]** | multer configs |
| PDF generation | Server PDFKit from snapshots; buffer response | **Confirmed [V]** | `invoices.ts:423` |
| Design system reuse | Tokens portable; CSS/shell not | **Confirmed [V]** | `tokens.css` |
| Infrastructure compatibility | Unknown for live; repo has none | **Unchanged [U]** | doc 09 |
| File journey not persisted | Confirmed again: only `/api/files*`, products, sales-members, banks, firms are called by `NewFileLoggedIn` | **Confirmed [V]** | grep of `apiRequest` |
| Disbursement UI orphaned | `Disbursements.tsx` has no importer; `FileApprove.tsx` only used by itself (calls `/approve`,`/reject`) | **Confirmed [V]** | grep |

## 5. Remaining unverifiable items (cannot be resolved from the repo)
Live exposure/TLS/proxy limits/backups/server timezone; whether `banking statements/*.pdf` are real; production data volume; ownership of Apple/Google/Expo accounts; business rule for TDS (2/10 vs 194H) and per-firm invoice series; whether Team users need restricted access. These appear as decisions or checklist gates in 13 and 16.

## 6. Duplicate recommendations merged
Idempotency, pagination and computed-fields recommendations appeared in 02/04/07/08/10/11; the single authoritative list is **13 §B**. Roadmaps in 11 and 15 overlap; **15 supersedes 11**.
