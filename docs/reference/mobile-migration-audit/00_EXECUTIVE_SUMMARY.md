# 00 — Executive Summary: DSA Mobile App — Repository Audit & Migration Blueprint

**Status:** Audit and documentation only. No application code, configuration, database, dependency or deployment file was changed; no mobile project was created; the live server was not touched.
**Audited commit:** `599ee90` (`main`). **Date:** 2026-11-26.

## Evidence legend
**[V]** verified in code · **[I]** inferred · **[R]** risk · **[Rec]** recommendation · **[U]** unknown / requires verification.

## Document set
| # | Document | Contents |
|---|---|---|
| 00 | this file | summary, findings, next step |
| 01 | [Existing architecture](01_EXISTING_ARCHITECTURE_AUDIT.md) | structure, runtime, patterns, config, build |
| 02 | [Backend API inventory](02_BACKEND_API_INVENTORY.md) | every endpoint, grouped by feature |
| 03 | [Authentication & security](03_AUTHENTICATION_SECURITY_AUDIT.md) | what exists (nothing) and RN compatibility |
| 04 | [Database & business logic](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) | schema, rules, what must stay server-side, SQLite assessment |
| 05 | [Frontend & design system](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md) | screens, navigation, tokens |
| 06 | [Web→mobile feature mapping](06_WEB_TO_MOBILE_FEATURE_MAPPING.md) | 33 features classified MVP / P2 / desktop-first / investigate |
| 07 | [Recommended mobile architecture](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) | stack, folders, flows, offline, security, testing |
| 08 | [Backend reusability & changes](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md) | reuse / modify / missing / do-not-duplicate |
| 09 | [Infrastructure & deployment](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md) | what the repo says, what is unknown |
| 10 | [Risks, gaps, decisions](10_RISKS_GAPS_AND_DECISIONS.md) | 30 findings, 10 decisions |
| 11 | [Phased roadmap](11_PHASED_IMPLEMENTATION_ROADMAP.md) | dependency-ordered phases 0–12 + backend track |

## What the system is [V]
One repo; Express + TypeScript API (16 routers, 86 handlers) with inline SQL over a single SQLite file (WAL, FKs on, 26 tables), serving a React 18/Vite SPA from the same process; PDFKit for invoices; a Python script for bank-statement parsing; local-disk uploads. Strong server-side rules exist for GST computation, invoice numbering/snapshots, disbursement caps, statement reconciliation, P&L and GST/TDS reports.

## Major findings
1. **There is no authentication.** Commit `599ee90` removed login; every request runs as the first Superadmin and all role checks are no-ops [V]. `docs/PRODUCTION_AUDIT.md` and the README still describe a login system that no longer exists.
2. **The API is largely reusable for mobile**, but unbounded list endpoints (`/api/invoices`, `/api/accounts`, `/api/disbursements`), non-idempotent money POSTs and non-uniform error/response envelopes need additive fixes.
3. **Some business rules live only in the web client** (receivable allocation, commission math, accounts record status) and the dashboard endpoint uses a different TDS rule — mobile must not become a third copy.
4. **Parts of the web UI are not backed by persistence:** the "file journey" (queries, document collection, disbursement pad, notes) is React state only; Telecalling has no API; the only caller of `/api/disbursements` is an orphaned screen. Multi-tranche processing exists in the API but is not exercised by the active UI.
5. **No clients API:** clients exist only inside file records and are overwritten on file create/edit (shared client row).
6. **Deployment is not represented in the repo** (no Docker/proxy/CI/process manager); `dotenv` is installed but never loaded; paths are cwd-relative; tests seed the dev database.
7. **SQLite remains suitable** for this workload; no migration recommended (conditions and revisit triggers in [04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) §6).
8. **Design system is well specified** (`ui_design_system_source_of_truth.md`, `tokens.css`) and portable as tokens; web screens (dense tables, keyboard layer) are not.

## Critical / high risks (full list in [10](10_RISKS_GAPS_AND_DECISIONS.md))
- **Critical:** R-01 open API / no auth.
- **High:** R-02 unknown exposure & TLS; R-03 possibly real statements committed to git; R-04 `REAL` money columns; R-05 duplicated/inconsistent logic; R-06 non-persisted features; R-07 unbounded lists; R-08 non-idempotent writes.

## Backend changes potentially required (detail in [08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md))
Auth + sessions + enforced roles (BC-01, coordinated with the web client) · additive pagination/search (BC-03) · server-computed receivable/commission/status fields (BC-04, BC-07) · idempotency keys (BC-05) · status/CHECK alignment (BC-08) · optional optimistic concurrency (BC-09) · configurable paths/env + isolated test DB (BC-14, BC-22) · error hygiene and audit coverage (BC-13, BC-16) · later: device registry/push (BC-12), min-app-version (BC-18), optional `/clients` (BC-10).

## Mobile scope recommendation (detail in [06](06_WEB_TO_MOBILE_FEATURE_MAPPING.md))
**MVP (read-first):** sign-in, dashboard, search, files list/detail/status, basic create file, invoice list/detail/PDF, accounts read-only. **Phase 2:** invoice creation, receipts, sub-commission, reports, banking tagging, compliance, tranches, push. **Desktop-first:** statement upload, user/settings admin, ledger-tree editing, file delete. **Investigate first:** file-journey persistence, Telecalling, approvals, Team-role scope.

## Recommended stack [Rec]
Expo + React Native + TypeScript, Expo Router, TanStack Query, Axios, React Hook Form + Zod, `expo-secure-store`, native file/document modules; Zustand only if justified (Context acceptable). Thin client: all financial logic stays on the server ([07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md)).

## Areas that could not be fully audited
Live production server/proxy/TLS/backups; contents of the committed PDFs; line-level behaviour of the largest UI modules; internals of `parse_bank_statement.py`, `bankStatementService` parsing, and `pdfService` layout; real data volumes/load; `xlsx` advisory status (reported by an earlier doc, not re-verified); git history of the removed login implementation.

## Recommended next phase
**Phase 0 of [11](11_PHASED_IMPLEMENTATION_ROADMAP.md):** decide D-01/D-02/D-04/D-10 (auth model, Team scope, exposure, coordinated web release), answer the product questions D-05/D-06, verify the live topology read-only, set up a staging environment — then begin the backend track (BT-1: config/paths/test DB, BT-2: auth). **Do not start the mobile project before Phase 0 decisions and BT-2 staging availability.**

*Stopped as instructed: no implementation, no React Native project, no further phase without explicit approval.*

## Review addendum
Documents 12–16 ([review](12_AUDIT_REVIEW_AND_VALIDATION.md), [final decisions](13_FINAL_ARCHITECTURE_DECISIONS.md), [MVP scope](14_FINAL_MOBILE_MVP_SCOPE.md), [implementation sequence](15_FINAL_IMPLEMENTATION_SEQUENCE.md), [readiness checklist](16_IMPLEMENTATION_READINESS_CHECKLIST.md)) supersede 06 (MVP cut), 07/08 (decisions/backend list) and 11 (roadmap) where they differ.
