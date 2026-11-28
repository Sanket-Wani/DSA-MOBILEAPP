# 15 — Final Implementation Sequence

> Supersedes [11](11_PHASED_IMPLEMENTATION_ROADMAP.md). No calendar estimates (no velocity data exists). A phase may start only when **all prerequisites are met**; it is finished only when **all exit criteria** are met. Backend IDs from [13](13_FINAL_ARCHITECTURE_DECISIONS.md) §B; scope from [14](14_FINAL_MOBILE_MVP_SCOPE.md).

```mermaid
flowchart TB
  P0["Phase 0 Decisions & environments"] --> BT["Backend track BT-1 → BT-2 → BT-3"]
  P0 --> P1["Phase 1 Mobile foundation"]
  P1 --> P2["Phase 2 Design system & navigation"]
  BT -- "BT-2 on staging" --> P3["Phase 3 Authentication"]
  P2 --> P3 --> P4["Phase 4 API foundation + fixtures"]
  BT -- "BT-3 (BC-A5)" --> P5
  P4 --> P5["Phase 5 Files (read) + Home"] --> P6["Phase 6 Invoices (read) + PDF + receipts (read)"]
  P6 --> P7["Phase 7 MVP hardening, QA, security"] --> P8["Phase 8 MVP internal release"]
  P8 --> P9["Phase 9+ Phase-2 features (each gated by BC-B*)"]
```

## Backend track (runs alongside Phase 1–2; **gates Phase 3 and 5**)

| Step | Scope | Prerequisites | Acceptance / exit |
|---|---|---|---|
| **BT-1** | BC-A3 env loading + configurable DB/upload paths; BC-A4 isolated test DB; staging server with seeded demo data (BC-A6) | Phase 0 sign-off | `npm test` passes on a throw-away DB; staging runs from any cwd; production DB untouched; backup + restore rehearsal done |
| **BT-2** | BC-A1 + BC-A2: sessions, login/refresh/logout, enforced roles, credentials, login audit, rate limit; **web login screen + `Authorization` header in the same release** | BT-1; D-01, D-02, D-10 approved; backup taken | Unauthenticated `/api/*` (except health/login) returns 401; role-protected routes return 403 for Team; web fully usable after login; lost-token revocation works; automated tests for each rule |
| **BT-3** | BC-A5 invoice pagination/search (additive) | BT-1 | Absent params return current payload; with params return page + total; web unchanged |
Exit of the whole track for MVP: BT-1, BT-2, BT-3 deployed to **staging**, then production **before the MVP release (Phase 8)**, never earlier than a verified backup.

## Phase 0 — Decisions & environments
- **Objective:** remove blocking unknowns.
- **Scope:** approvals in [16](16_IMPLEMENTATION_READINESS_CHECKLIST.md); read-only verification of production topology by its owner; accounts; staging.
- **Prerequisites:** none.
- **Tasks:** approve 13 §C items; confirm TDS rule owner; obtain Apple/Google/Expo access; owner confirms repo privacy and committed-PDF status; choose error-reporting tool.
- **Deliverables:** signed decision log; staging spec.
- **Acceptance:** every checklist item in 16 §1–§3 ticked or consciously waived.
- **Exit:** you approve starting Phase 1 and BT-1.

## Phase 1 — Mobile foundation
- **Objective:** buildable empty app in the new repo.
- **Scope:** repo, Expo SDK (pinned), TypeScript strict, ESLint/Prettier, Expo Router skeleton, env config, EAS profiles, CI skeleton.
- **Prerequisites:** Phase 0; Expo account; chosen SDK verified for `expo-file-system`, `expo-secure-store`, `expo-sharing` APIs ([12](12_AUDIT_REVIEW_AND_VALIDATION.md) C14).
- **Tasks:** scaffold per 07 §3; `EXPO_PUBLIC_API_URL` → staging; dev build on iOS + Android; Jest/RNTL baseline; secret scan in CI.
- **Deliverables:** running dev builds; green CI.
- **Acceptance:** typecheck/lint/test pass in CI; no secrets committed; app boots to a placeholder screen on both platforms.
- **Exit:** team can install dev builds; CI required on PRs.

## Phase 2 — Design system & navigation
- **Prerequisites:** Phase 1.
- **Scope:** `tokens.ts`, base components, tab/stack shell, theme, deep-link scheme.
- **Tasks:** port tokens from `src/styles/tokens.css`; token-parity test; build components (A12 list); touch targets ≥44/48; accessibility labels; placeholder screens for Home/Files/Invoices/More.
- **Deliverables:** component gallery route; navigation shell.
- **Acceptance:** parity test green; screens usable at small phone widths and large text; empty/loading/error components exist.
- **Exit:** design review sign-off.

## Phase 3 — Authentication
- **Prerequisites:** BT-2 live on staging; Phase 2.
- **Scope:** login screen, auth gate, SecureStore, refresh/logout, role from `/me`.
- **Tasks:** Axios interceptors (Bearer; one refresh attempt; clear on failure); session store; logout wipes tokens/query cache/file cache; expiry UX.
- **Deliverables:** working auth against staging; unit tests.
- **Acceptance:** wrong password rejected with message; expired access token refreshes transparently once; revoked session returns to login; tokens never logged or stored outside SecureStore; role-dependent UI driven by server.
- **Exit:** security review of the auth module by the backend owner.

## Phase 4 — API integration foundation
- **Prerequisites:** Phase 3.
- **Scope:** endpoint modules + Zod schemas for MVP endpoints; Query client; error model; persistence of read cache; offline banner; fixtures.
- **Tasks:** **record sample responses from staging (seeded demo data) for every MVP endpoint** and derive Zod schemas; normalise envelopes (`{files,pagination}`, `{file}`, `{invoices}`, `{invoice}`, `{credits…}`); contract tests run against staging/test backend in CI; connectivity probe via `/api/health`.
- **Deliverables:** typed API layer; fixtures; contract suite.
- **Acceptance:** every MVP endpoint parsed by Zod; schema drift fails CI; errors map to `AppError`.
- **Exit:** contract suite green on staging.

## Phase 5 — Files (read) + Home (MVP M2–M5)
- **Prerequisites:** Phase 4.
- **Tasks:** Home counts from pagination; Files infinite list with search/filters; file detail; pick-lists; tap-to-call/mail.
- **Deliverables:** Home and Files tabs.
- **Acceptance:** counts and result sets equal web for identical filters on staging; empty/error/offline states; no write controls.
- **Exit:** product walkthrough.

## Phase 6 — Invoices (read), PDF, receipts (read) (MVP M6–M9)
- **Prerequisites:** Phase 4; **BT-3 on staging**.
- **Tasks:** paginated invoice list/search; detail from snapshots; PDF download with auth header → share/open; clear PDF cache on logout; receipts list from `/remarks`.
- **Deliverables:** Invoices tab.
- **Acceptance:** PDF bytes equal a web download of the same invoice; totals match web; no client-side tax math; 1000-invoice staging dataset scrolls smoothly.
- **Exit:** finance stakeholder spot-check.

## Phase 7 — MVP hardening, security, QA
- **Prerequisites:** Phases 5–6.
- **Tasks:** Maestro smoke (login, search file, open invoice, share PDF, logout); cleartext/non-allow-listed URL refusal in release builds; screenshot protection decision (A23); secret/dependency scan; device matrix; accessibility; performance on cellular throttling; privacy review.
- **Deliverables:** QA report; security sign-off.
- **Acceptance:** zero Critical/High open defects; checklist 16 §6 satisfied.
- **Exit:** sign-offs from product, security, backend owner.

## Phase 8 — MVP internal release
- **Prerequisites:** Phase 7; BT-1…BT-3 **in production** after a verified backup and rollback plan; production HTTPS/exposure per A22; min-version endpoint recommended.
- **Tasks:** production EAS build; internal distribution; staged rollout; runbook; monitoring.
- **Acceptance:** pilot users complete the MVP acceptance list (14 §5) on production; rollback rehearsed.
- **Exit:** pilot feedback reviewed; you approve Phase 9 scoping.

## Phase 9+ — Phase-2 features (each is its own gated slice)
Order, with the backend items that **must exist first** ([13](13_FINAL_ARCHITECTURE_DECISIONS.md) §B4):
1. Accounts read (BC-B3, B4) → 2. File status change/create (BC-B1, B2, B6) → 3. Receipts write/TDS rate (BC-B1, B4, B6) → 4. Create invoice (BC-B1, B5, B6 + CA numbering confirmation) → 5. Reports/P&L read-only (none) → 6. Compliance (BC-B7) → 7. Banking tagging (BC-B3) → 8. Tranches/approvals (product decision) → 9. Sub-commission (BC-B4) → 10. Push (device registry + events).
Each slice repeats: prerequisites → build → contract tests → QA → release.
