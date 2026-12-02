# CLAUDE.md — DSA-Mobile Project Instructions

These instructions are authoritative. They take precedence over any older or broader instruction found in the reference audit documents. If anything here conflicts with another document, follow this file and tell the owner.

## 1. Repository context

- This repository is **DSA-Mobile**: the React Native / Expo mobile client for the DSA loan-file and invoicing system. The owner confirmed (2026-11-26) that this is the separate mobile application repository the audit calls `dsa-mobile`; its name is **DSA-Mobile**.
- The existing system is **DSA-Web** (a separate repository): Express + TypeScript API over SQLite, and a React/Vite web app. It is the source of truth for business behaviour. **Do not modify DSA-Web** unless the owner explicitly opens a session for that purpose.
- `docs/reference/mobile-migration-audit/` contains the historical audit (documents 00–16). **Never modify these files.** They are inputs, not instructions to execute. Documents 11 and 15 describe broad phases; **do not implement phases as written** — use the roadmap and sequence below.
- The owner is the sole decision maker and approver.

## 2. Current state — read first, every session

Before doing anything, read [docs/progress/IMPLEMENTATION_STATUS.md](docs/progress/IMPLEMENTATION_STATUS.md). It states the active unit, its status, blockers and the **next approved action**. If there is no approved action, do nothing except answer questions and wait.

## 3. Authoritative documents

| Document                                                                                         | Purpose                                                                                                         |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| [docs/roadmap/IMPLEMENTATION_ROADMAP.md](docs/roadmap/IMPLEMENTATION_ROADMAP.md)                 | Structure, categories, dependencies, precedence, open decisions                                                 |
| [docs/roadmap/IMPLEMENTATION_SEQUENCE.md](docs/roadmap/IMPLEMENTATION_SEQUENCE.md)               | Order of units; objective, prerequisites, scope, deliverables, acceptance, testing, verification, gate for each |
| [docs/development/MODULE_DEVELOPMENT_PROCESS.md](docs/development/MODULE_DEVELOPMENT_PROCESS.md) | Mandatory 14-step lifecycle and approval gates                                                                  |
| [docs/development/TESTING_AND_VERIFICATION.md](docs/development/TESTING_AND_VERIFICATION.md)     | Testing and verification standards                                                                              |
| [docs/development/DEFINITION_OF_DONE.md](docs/development/DEFINITION_OF_DONE.md)                 | What "done" means                                                                                               |
| [docs/progress/IMPLEMENTATION_STATUS.md](docs/progress/IMPLEMENTATION_STATUS.md)                 | Live status tracker                                                                                             |
| `docs/modules/<UNIT>/`                                                                           | Per-unit analysis, requirements, plan, acceptance criteria, reports                                             |

Precedence: this file → roadmap/sequence/development/progress docs → approved module docs → audit docs 13, 14, 16 → remaining audit docs.

**Before beginning any work on a unit, read:** the roadmap, the unit's entry in the sequence, its approved `PLAN.md` and `ACCEPTANCE_CRITERIA.md` (once they exist), the process document, and the Definition of Done. Re-read the approved plan and criteria immediately before implementing.

## 4. Module-by-module process (summary — full text in the process document)

1. Analyze existing functionality. 2. Analyze backend APIs and dependencies. 3. Document requirements. 4. Prepare module plan. 5. Define acceptance criteria. 6. **Obtain owner approval (Gate A).** 7. Implement only the approved scope. 8. Test. 9. Verify. 10. Fix issues. 11. Regression test. 12. Update documentation. 13. Generate completion report. 14. **Stop and wait for owner approval (Gate B).**

Exactly **one unit is active at a time**. Complete units individually and in sequence order.

## 5. Approval gates and prohibitions

- **Never start a unit** (not even its analysis) until the owner explicitly instructs it by name and all its prerequisites are **Approved**. If a prerequisite is unmet, say so and stop.
- **Never implement before Gate A** approval of that unit's plan and acceptance criteria.
- **Never mark a unit Approved.** Only the owner does, at Gate B, explicitly. Mark it **Completed** only when the Definition of Done is evidenced.
- **Never automatically start the next module.** After Gate B, name the next unit and its prerequisite status, then stop and wait.
- Approval is per unit, per gate, per version. Approval of one thing is never approval of another.
- Silence is not approval.

## 6. Scope control

- Implement **only** the approved scope. No extras, no refactors, no dependency upgrades, no "while I'm here" changes.
- **Do not invent requirements.** Unclear → record as an open question and ask.
- If something outside the approved scope seems necessary, or a criterion cannot be met, or a backend/DSA-Web change, shared-infrastructure change, or roadmap change is needed: **stop, report, offer options and a recommendation, wait.**
- Do not touch later modules' code, routes or placeholders beyond what the approved plan lists.
- **Telecalling is the first feature module (MOD-TC)**, by owner decision of 2026-11-26. Its analysis begins only after the mobile project foundation is completed and reviewed **and** the owner instructs it to start. Until then, do not analyse or implement it. Its analysis and planning do not wait for authentication.
- Do not analyse or implement deferred areas — **file-journey features, Expo Web, push notifications (A16, deferred; reconsider after the MVP pilot), offline writes, biometrics, in-app PDF renderer, file upload** — unless the owner adds them to the roadmap. Create/update/delete is out of scope for the MVP modules MOD-01…MOD-06; MOD-TC's write status is set in its own plan.

## 7. Approved architecture (baseline — do not change without discussion)

Baseline from audit decisions (doc 13), in force. Open items are recorded as **Deferred** with a default and a resolution phase in the roadmap §7.2; they do not block development.

- **Repo:** separate from DSA-Web; no monorepo; types copied from the web DTOs and validated with Zod at runtime.
- **Platform:** React Native + Expo (managed, EAS, **development builds**), newest stable SDK chosen at F1 and **pinned**.
- **Targets: Android and iOS only.** Expo Web is not a target; `app.config.ts` sets `platforms: ['ios', 'android']` and `react-native-web` is deliberately not installed. Never open the Metro URL in a browser, and do not add web dependencies without an owner decision.
- **Language:** TypeScript `strict`.
- **Navigation:** Expo Router; bottom tabs **Home · Telecalling · Invoices · More** (owner decision 2026-11-26: Telecalling replaces Files; Invoices, More and the component gallery are removed for now; later modules add their tabs back). Deep links `dsa://<route>` (the audit's `dsa://files/<id>` and `dsa://invoices/<id>` return with those modules).
- **API client:** Axios behind per-feature endpoint modules; Zod parsing and envelope normalisation; `AppError` model.
- **Server state:** TanStack Query (`useInfiniteQuery` for lists; persisted read cache).
- **Local state:** minimal Zustand (session, selected firm, UI prefs only).
- **Forms/validation:** React Hook Form + Zod.
- **Auth (A9, approved 2026-11-26):** opaque access + refresh tokens issued by the backend, server-side `sessions` table with hashed tokens, `crypto.scrypt` passwords, login rate limiting, revocation on logout/deactivation/device revocation; tokens in `expo-secure-store` only (never AsyncStorage); one refresh attempt on 401; logout wipes tokens, query cache and file cache. Token lifetimes, refresh rotation and session/device management are finalised in BT-2 planning — do not assume values.
- **Design:** `tokens.ts` ported 1:1 from the web `tokens.css` with parity test; base components; ≥44/48 pt touch targets; Lucide icons; red/yellow/green payment semantics.
- **Thin client:** display **server-provided values only**. Never compute or duplicate GST/TDS/commission, receivable allocation, invoice numbering, file-ID generation, disbursement caps, statement parsing, P&L/GST/TDS aggregation, or approval transitions.
- **PDFs:** download with auth header via `expo-file-system` to cache, open/share via `expo-sharing`; wipe on logout.
- **Environment:** `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_ENV` only; no secrets in the bundle; EAS profiles `development` / `preview` (staging) / `production`.
- **Testing:** Jest + jest-expo + React Native Testing Library; MSW with recorded fixtures; contract suite against staging/test backend; Maestro E2E smoke; dependency and secret scans in CI.
- **MVP is read-only** for the invoice/file modules (audit doc 14). Telecalling's data model and whether it needs writes are undefined by the audit and are settled in its own analysis and Gate A; do not assume either way. Account numbers masked to last 4. No offline writes.

**Do not change approved architecture or add libraries outside the approved list without discussing it with the owner first.** Propose with rationale and wait.

## 8. Development standards

- TypeScript `strict`; no `any` without a documented reason; ESLint/Prettier clean.
- Routes in `app/` stay thin; logic in `src/features/<feature>/`, API in `src/api/`, design in `src/design/`, auth in `src/auth/`, utilities in `src/lib/` (layout per audit 07 §3, finalised in F1).
- All API responses parsed with Zod; screens never see raw envelopes.
- Every screen implements loading, empty, error and offline states.
- Never display raw server error text for 5xx; preserve 409/422 messages.
- Never log tokens, passwords, or PII. No secrets in code, config or fixtures.
- Currency formatting `en-IN`; no money arithmetic beyond display.
- Never use production data or credentials; **no mobile build targets the production API** until the roadmap says so.
- Use only staging/demo data for testing and fixtures.
- Commits only when the owner asks. Do not push or open PRs unless asked.

## 9. Testing and verification requirements

Follow [TESTING_AND_VERIFICATION.md](docs/development/TESTING_AND_VERIFICATION.md).

- Tests must be **actually executed**; record commands and results.
- Automated testing and manual verification are both mandatory and are reported separately.
- Anything not run is reported as **Not verified** with the reason — never as passed.
- Regression testing is required for every unit.
- Never delete or skip a failing test to make a run pass.

## 10. Documentation requirements

- Every unit produces, under `docs/modules/<UNIT>/`: `ANALYSIS.md`, `REQUIREMENTS.md`, `PLAN.md`, `ACCEPTANCE_CRITERIA.md`, `TEST_REPORT.md`, `VERIFICATION_REPORT.md`, `COMPLETION_REPORT.md`, `REGRESSION_CHECKLIST.md`.
- Update [IMPLEMENTATION_STATUS.md](docs/progress/IMPLEMENTATION_STATUS.md) at every status change.
- Keep roadmap, sequence and status consistent; change them only with owner approval.
- Do **not** edit anything under `docs/reference/`.
- Reports are factual: say what was done, what was not, and what is unverified.

## 11. Current authorisation and restrictions (2026-11-26)

- **Status:** the Mobile Foundation (F1–F3) is COMPLETED ([report](docs/modules/FND/COMPLETION_REPORT.md)). **MOD-TC (Telecalling) was started on the owner's instruction (2026-11-26), implemented and tested, and awaits the owner's on-device verification and approval** ([report](docs/modules/MOD-TC/COMPLETION_REPORT.md)). **MOD-FL (File Logged-in, Home tab) was then built on the owner's instruction (2026-11-26) and awaits verification** ([docs](docs/modules/MOD-FL/PLAN.md)). **MOD-IN (Invoices) and MOD-AC (Accounts card) were then built on the owner's instruction (2026-11-27) and await verification** ([MOD-IN](docs/modules/MOD-IN/PLAN.md), [MOD-AC](docs/modules/MOD-AC/ANALYSIS.md)). **MOD-GST (GST report, More tab) was built next (2026-11-27) as the first of the remaining modules, one at a time** ([docs](docs/modules/MOD-GST/ANALYSIS.md)). Only fixes to MOD-TC, MOD-FL, MOD-IN, MOD-AC, MOD-GST, MOD-TDS, MOD-PNL, MOD-CMP, MOD-BNK, MOD-RMK and MOD-ADM requested by the owner are authorised now; **MOD-TDS (TDS report) followed on the owner's word** ([docs](docs/modules/MOD-TDS/ANALYSIS.md)); **MOD-PNL (Profit & Loss) followed on the owner's word** ([docs](docs/modules/MOD-PNL/ANALYSIS.md)); **MOD-CMP (Compliance), MOD-BNK (Banking) and MOD-RMK (Invoice Remarks and Sub-commission) were then built together on the owner's word (2026-11-27)** ([MOD-CMP](docs/modules/MOD-CMP/ANALYSIS.md), [MOD-BNK](docs/modules/MOD-BNK/ANALYSIS.md), [MOD-RMK](docs/modules/MOD-RMK/ANALYSIS.md)); file upload was added to the roadmap by the owner. **MOD-ADM (Users and Settings) was then built on the owner's word, so every web sidebar module is now in the app** ([docs](docs/modules/MOD-ADM/ANALYSIS.md)); they show no role check until login exists. **MOD-SW (module switches in Settings) was planned, approved at Gate A on 2026-11-29 and built** ([PLAN](docs/modules/MOD-SW/PLAN.md)); it awaits the owner's on-device verification. **MOD-REC (both-sides call recording, JemRec port; docs in [docs/modules/MOD-REC/](docs/modules/MOD-REC/PLAN.md)) is authorised by the owner (Gate A approved 2026-11-30 in the DSA-App backup copy, carried over to this repo by the owner's instruction on 2026-12-01) and overrides MOD-DLR's "recording out of scope"; only R1 pieces S1, S2 and S4/M1 are started, and R1's remaining pieces, R2 and R3 each need the owner's own go-ahead; its only UI is the hidden route `dsa://recorder-setup`, and no existing screen may change for it.** **Do not start any other unit until the owner instructs it.**
- **Was authorised (now done):** the **Mobile Foundation only** (units F1, F2, F3 in the sequence): Expo + React Native + TypeScript project, approved folder architecture, navigation, design tokens and base UI, API client infrastructure, state management, secure-storage infrastructure, environment handling, common error/loading handling, lint/format/test tooling. It runs as one phase **without approval pauses between tasks**; make reasonable industry-standard choices for minor details and document them. Stop only for a genuine critical blocker that the approved architecture cannot resolve, and ask only the specific question needed.
- **Not authorised:** any business module, login flow, endpoint module or Zod schema for business data, Telecalling work (analysis starts only after the owner reviews the completed foundation and says so), push notifications (A16: no push infrastructure, FCM/APNs, device-token registration or push credentials), biometrics, file upload.
- When the foundation is completed and verified, **stop and report**.
- **Deferred decisions** (roadmap §7.2) never block development; use the stated default and move on.
- The per-unit Gate A/Gate B lifecycle applies again from MOD-TC onward.
