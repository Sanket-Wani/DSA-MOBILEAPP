# DSA-Mobile — Implementation Roadmap (Authoritative)

> **Status:** Authoritative. Supersedes `docs/reference/mobile-migration-audit/11_PHASED_IMPLEMENTATION_ROADMAP.md` and the roadmap role of `15_FINAL_IMPLEMENTATION_SEQUENCE.md`. Those files remain unmodified as historical audit records.
> **Last updated:** 2026-11-26 · **Companion documents:** [IMPLEMENTATION_SEQUENCE.md](IMPLEMENTATION_SEQUENCE.md) · [MODULE_DEVELOPMENT_PROCESS.md](../development/MODULE_DEVELOPMENT_PROCESS.md) · [TESTING_AND_VERIFICATION.md](../development/TESTING_AND_VERIFICATION.md) · [DEFINITION_OF_DONE.md](../development/DEFINITION_OF_DONE.md) · [IMPLEMENTATION_STATUS.md](../progress/IMPLEMENTATION_STATUS.md)

## 1. The governing rule

**One unit of work at a time.** The application is **not** built as a whole. Every phase and every feature module is individually analysed, planned, approved, implemented, tested, verified, documented, reported and approved by the owner before anything after it begins. Completing a unit, and the owner approving it, does **not** authorise the next unit; the owner must explicitly instruct that the next unit start.

**Owner directive, 2026-11-26 (supersedes the per-unit approval loop for the foundation only).** The owner finalised the architecture decisions needed now and authorised the **Mobile Foundation** (units F1, F2, F3 below) to be executed as **one phase, without approval pauses between its tasks**, with a single completion report. P0 and BT-1 are **not** prerequisites of the foundation; unresolved decisions that the foundation does not need are recorded as **Deferred** (§7) and **do not block development**. After the foundation is completed and verified, work stops; the owner reviews it and instructs the start of Telecalling analysis (MOD-TC). From MOD-TC onward the full unit lifecycle and both gates apply again.

This rule overrides any broader wording in the original audit documents, including phrases such as "Phase N", "Phases 3–10 feature-complete", or "parallel tracks". Where an original document describes a phase as a bundle of work, that bundle is split into the individually gated units below.

## 2. Work categories

Every unit in the roadmap belongs to exactly one category. The category tells you what kind of approval and what kind of verification it needs.

| Category | Code | What it is | Units |
|---|---|---|---|
| **Project foundation** | `P`, `F` | Decisions, environments, and the empty buildable app with its common infrastructure. No product features. | P0 (deferred items only), F1, F2, F3 |
| **Backend prerequisites** | `BT` | Changes in the **DSA-Web repository / environments** that mobile depends on. Tracked here, executed there under their own approvals. | BT-1, BT-2, BT-3 |
| **Shared infrastructure** | `S` | Cross-cutting layers every feature module relies on. | S1, S2 |
| **Feature modules** | `MOD` | One user-facing capability each. Implemented strictly one at a time. | MOD-TC (Telecalling, first), then MOD-01 … MOD-06 |
| **Integration** | `INT` | Cross-module verification of the assembled MVP. No new features. | INT-1 |
| **Testing & hardening** | `T` | Release-grade quality, security and device verification. | T1 |
| **Release** | `R` | Production build and controlled distribution. | R1 |
| **Post-MVP modules** | `X` | Phase-2 slices from the audit. Not scheduled; each needs its own scoping approval. | X-01 … X-10 (candidates) |

## 3. Roadmap at a glance

Order is strict. Each unit starts only when the previous unit is **Approved** and the owner has instructed the start. See [IMPLEMENTATION_SEQUENCE.md](IMPLEMENTATION_SEQUENCE.md) for the full definition of each unit.

| # | Unit | Category | Original audit phase | Needs before it can start (summary) |
|---|---|---|---|---|
| 1 | **P0** Decisions & environments | Foundation | 0 | Not a gate for the foundation (owner directive); remaining items tracked as Deferred in §7 |
| 2 | **BT-1** Config, test DB, staging | Backend | BT-1 | Not required for the foundation; required before any live-API work |
| 3 | **F1** Mobile project foundation | Foundation | 1 | Owner authorisation (done 2026-11-26) |
| 4 | **F2** Design system & navigation | Foundation | 2 | F1 (same phase) |
| 4a | **F3** Foundation infrastructure (API client, state, secure storage, errors/loading) | Foundation | 4 (generic part) | F2 (same phase) |
| 5 | **BT-2** Auth + credentials + web login | Backend | BT-2 | BT-1; A9 approved; D-02, D-10 settled in BT-2 planning |
| 6 | **S1** Authentication (login flow, session logic, minimal sign-out control) | Shared infra | 3 | F3, BT-2 on staging |
| 7 | **S2** API endpoint modules, schemas, fixtures, contract tests | Shared infra | 4 | S1 |
| 8 | **BT-3** Invoice pagination/search | Backend | BT-3 | BT-1 |
| 4b | **MOD-TC** Telecalling *(owner decision 2026-11-26: the first feature module, immediately after the foundation)* | Feature | none — audit classed it Deferred | Foundation (F1–F3) completed and approved. Analysis and planning do not wait for BT-2/S1/S2; any of those that its plan needs become prerequisites of its **implementation** only |
| 4c | **MOD-FL** File Logged-in (Dashboard) *(owner request 2026-11-26, after MOD-TC)* | Feature | none — owner-defined from reference screenshots; writes via the web's endpoints | Foundation completed |
| 4d | **MOD-IN** Invoices and **MOD-AC** Accounts *(owner request 2026-11-27, after MOD-FL)* | Feature | none — owner-defined from reference screenshots; MOD-IN writes (creates invoices) through the web's endpoints | Foundation completed |
| 9 | **MOD-01** Files (read) | Feature | 5 (part) | S2 |
| 10 | **MOD-02** Home | Feature | 5 (part) | MOD-01 |
| 11 | **MOD-03** Invoices — list & detail | Feature | 6 (part) | S2, BT-3 on staging |
| 12 | **MOD-04** Invoice PDF | Feature | 6 (part) | MOD-03 |
| 13 | **MOD-05** Invoice receipts (read) | Feature | 6 (part) | MOD-03 |
| 14 | **MOD-06** About / app info | Feature | MVP M10 | S1 |
| 15 | **INT-1** MVP integration verification | Integration | 7 (part) | MOD-01…MOD-06 |
| 16 | **T1** MVP hardening, security, QA | Testing | 7 | INT-1 |
| 17 | **R1** MVP internal release | Release | 8 | T1; BT-1…BT-3 in production |
| 18+ | **X-nn** Post-MVP modules | Post-MVP | 9+ | R1 pilot review + scoping approval |

> **Note on BT-3.** The audit's diagram draws BT-3 as gating "Phase 5" (a renumbering leftover), while its Phase 6 text and doc 14 show that only the invoice list (MOD-03) needs it; `/api/files` is already paginated. **BT-3 gates MOD-03 only.** Its exact position among the backend units and the scope of its filters (firm/month) are finalised in BT-3 planning (§7, Deferred).
>
> **Order note.** MOD-TC (row 4b) follows the foundation directly. Rows 5–8 (BT-2, S1, S2, BT-3) follow when MOD-TC's plan or the authenticated modules need them; they are not forced ahead of Telecalling analysis. Row numbering is for reference, not a schedule beyond what is stated here.

## 4. Dependency map

```mermaid
flowchart TB
  F1["F1 Mobile foundation"] --> F2["F2 Design system & navigation"]
  F2 --> F3["F3 Foundation infrastructure"]
  F3 --> TC["MOD-TC Telecalling (first module; analysis independent of auth)"]
  P0["P0 deferred decisions"] -.-> BT1["BT-1 Config, test DB, staging"]
  BT1 --> BT2["BT-2 Auth + web login"]
  F3 --> S1["S1 Authentication"]
  BT2 -- "live on staging" --> S1
  S1 --> S2["S2 API integration foundation"]
  S2 --> BT3["BT-3 Invoice pagination"]
  S2 --> M1["MOD-01 Files"]
  M1 --> M2["MOD-02 Home"]
  BT3 -- "on staging" --> M3["MOD-03 Invoices"]
  M2 --> M3
  M3 --> M4["MOD-04 Invoice PDF"]
  M4 --> M5["MOD-05 Receipts"]
  M5 --> M6["MOD-06 About"]
  M6 --> I1["INT-1 Integration"]
  I1 --> T1["T1 Hardening & QA"]
  T1 --> R1["R1 Internal release"]
  R1 --> X["X-nn Post-MVP modules (each separately approved)"]
```

Arrows are **hard prerequisites**. Linear order in the table of §3 is the order of execution; no unit runs in parallel with another unless the owner explicitly approves that for a named pair of units.

## 5. How the original roadmap was adapted

### 5.1 What was kept
- Dependency logic: BC-A1 (auth) before any mobile authentication; staging environment before any mobile build targets an API; no mobile build ever targets the current unauthenticated production API.
- The backend track structure BT-1 → BT-2 → BT-3 with its acceptance criteria and the rule that web login ships in the same release as API auth.
- Read-only MVP principle: money-creating or data-changing features come after idempotency/concurrency/computed-field backend work (BC-B1…B7).
- Contract-test-first data layer: record fixtures from staging, derive Zod schemas, fail on envelope drift.
- Each phase's risks and "before proceeding" conditions, which became approval-gate conditions.
- Thin-client rule and the "must not be duplicated in mobile" list.

### 5.2 What changed

| Original | Adapted to |
|---|---|
| Phases were large bundles (e.g. "Phase 5 Files + Home", "Phase 6 Invoices + PDF + receipts") | Split into individually gated modules (MOD-01…MOD-05) |
| Backend track ran "in parallel" | Sequential by default; parallelism only by explicit owner approval |
| "Before proceeding" listed as a note | Converted into formal **Approval Gates** with required evidence |
| Testing was one late phase (Phase 7/11) | Testing is **inside every unit** (Definition of Done); T1 is an additional release-grade pass, not a substitute |
| No integration step | **INT-1** added for cross-module verification (deep links, logout wipe across all modules, shared cache behaviour) |
| Implied "continue to next phase" | Explicit prohibition on automatically starting any next unit |
| Phase-2 features appear as Phase 7–10 in doc 11 | Moved to post-MVP `X-nn` candidates per docs 14/15; not scheduled |

### 5.3 Where documents 11 and 15 differ
Document 15 states that it supersedes 11 (read-only MVP, invoices ahead of money features, Accounts moved to Phase 2, dashboard built from file counts rather than `/api/dashboard/metrics`). This roadmap follows 15 and 14 on scope, and 11 only where it adds technical detail that 15 omits (for example the error-reporting stub, `GET /api/health` probe, min-version gate, and the post-release backlog step).

### 5.4 Document precedence (highest first)
1. `CLAUDE.md`
2. The documents in `docs/roadmap/` and `docs/development/` and `docs/progress/`
3. Approved module documents under `docs/modules/<unit>/`
4. `docs/reference/mobile-migration-audit/13`, `14`, `16` (decisions, MVP scope, readiness checklist) — **as inputs and constraints**, subject to the open decisions in §7
5. Remaining audit documents (`00`–`12`, `15`) — historical background

If two documents conflict, the higher one wins. If the conflict is substantive, stop and ask the owner.

## 6. MVP scope anchor (from audit doc 14)

MVP is **read-only**. Features M1–M10 map to units as follows:

| MVP feature | Unit |
|---|---|
| M1 Sign-in / session / sign-out | S1 (with BT-2) |
| M2 Home counts and shortcuts | MOD-02 |
| M3 Files list (search, filters) | MOD-01 |
| M4 File detail | MOD-01 |
| M5 Filter pick-lists | MOD-01 (data from S2) |
| M6 Invoices list | MOD-03 (needs BT-3) |
| M7 Invoice detail | MOD-03 |
| M8 Invoice PDF | MOD-04 |
| M9 Invoice receipts (read) | MOD-05 |
| M10 About / app info | MOD-06 |

Explicitly **not** in MVP: accounts ledger, dashboard-metrics endpoint, any create/update/delete, push notifications, offline writes, biometric unlock, in-app PDF renderer, file upload.

**Telecalling (changed by owner decision, 2026-11-26).** The audit classed Telecalling as Deferred (C11: web screen is client-only with dummy data and no API; BC-20 "only if product confirms"). The owner has decided it is the **first feature module (MOD-TC)**, developed right after the mobile foundation is completed and approved. It is therefore **outside the audit's MVP definition (M1–M10)**; its scope, API mapping, data ownership and whether it writes data are established by its own analysis and Gate A, not assumed here. Analysis does not begin until the foundation is completed and the owner instructs it. Analysis and planning do not wait for authentication.

**Deferred and not to be analysed without instruction:** file-journey features, Expo Web. These have no unit in this roadmap. Adding any of them requires an owner decision and a roadmap update (see §9).

## 7. Decision register (final, 2026-11-26)

Principle: **only decisions the current work needs are settled now; everything else is Deferred with a resolution phase and does not block development.** The audit and the approved architecture are the source of truth. Minor implementation choices are made using industry-standard approaches and documented in the module/foundation notes instead of being escalated.

### 7.1 Approved / decided by the owner

| ID | Decision | Date |
|---|---|---|
| A9 / D-01 | Authentication: opaque access + refresh tokens, server-side sessions, hashed token storage, `crypto.scrypt`, login rate limiting, revocation on logout/deactivation/device revocation, SecureStore on mobile. Details (lifetimes, rotation, device management) finalised in BT-2 planning | 2026-11-26 |
| A16 | Push notifications **deferred for the MVP**. No push infrastructure, FCM/APNs integration, device-token registration or push credentials in the initial phases. May be reconsidered after the MVP pilot (post-MVP X-10) | 2026-11-26 |
| MOD-TC | Telecalling is the first feature module, immediately after the foundation | 2026-11-26 |
| Repo | This repository is **DSA-Mobile** | 2026-11-26 |
| Foundation | F1–F3 execute as one phase without intermediate approval pauses; P0/BT-1 are not prerequisites | 2026-11-26 |

### 7.2 Deferred (do not block development)

| ID | Decision | Default used meanwhile | Resolve by |
|---|---|---|---|
| A20 / D-08 | Distribution mode (internal first is the audit recommendation) | `eas.json` defines `development` / `preview` / `production` profiles with internal distribution for the first two; no store work | Before R1 |
| A22 / D-04 | Public HTTPS exposure of the production API | App enforces HTTPS for non-development environments; no production URL is configured anywhere | Principle at BT-1 planning; production timing at R1 |
| D-02 | Team vs Superadmin access scope | Parity first (audit recommendation) | BT-2 planning |
| D-10 | Web login ships with API auth | Yes (audit recommendation) | BT-2 planning |
| BT-3 | Position among backend units; invoice filter scope (firm/month vs search only) | Gates MOD-03 only (audit evidence) | BT-3 planning |
| Q-T1b | Whether Telecalling is subject to the read-only MVP rule | Decided by its own analysis | MOD-TC planning |
| MVP | Read-only first release for the audit's M1–M10 modules | Applies to MOD-01…MOD-05; not presumed for MOD-TC | Before MOD-01 planning |
| A18 | Error-reporting tool | Foundation provides a vendor-neutral `reporter` abstraction with a console/no-op implementation and PII scrubbing; no vendor SDK installed | T1 / before R1 |
| A23 | Screen-capture protection | Not implemented | T1 |
| Dark mode | In/out of MVP | Light theme only; tokens structured so dark can be added | Post-MVP |
| TDS rule | `tds_rate` 2/10 vs `194H` | Not used by any planned module | Before accounts/dashboard work (X-nn) |
| Home/About | Whether About is separate from S1 | **Resolved by correction, not a decision:** S1 includes a minimal sign-out control (so logout can be verified); MOD-06 remains the About screen | — |
| P0 checklist | Accounts (Apple/Google/Expo), staging, production topology, repo privacy, CI host | Not needed to build the foundation locally; EAS cloud builds and device distribution wait for accounts | Before the first device/preview build via EAS and before BT-1 |

### 7.3 Decisions text retained from the earlier register

**A9 (approved 2026-11-26):** opaque access and refresh tokens; server-side `sessions` table with hashed token storage; Node `crypto.scrypt` password hashing; login rate limiting; revocation on logout, account deactivation and session/device revocation; tokens in `expo-secure-store` on mobile. **Finalised later in BT-2 planning:** token lifetimes, refresh-rotation details, session/device management, and other implementation specifics. Authentication is required for the authenticated modules, but it does not block Telecalling analysis and planning where those can be done independently.

Decisions the audit marks **Approved recommendation** (A1–A8, A10–A15, A17, A19, A21, A24) form the **baseline architecture** and are in force. They change only through the process in §9.

## 8. Release policy
- No mobile build, in any profile, targets the current production API until BT-2 is live there.
- `preview` builds target **staging with seeded demo data only**.
- Push notifications are not built in the MVP (A16).
- First release is internal distribution (TestFlight / Play internal) after R1 prerequisites are met.
- Production backend changes require a verified backup and a rehearsed rollback.

## 9. Changing this roadmap
Only the owner can approve changes to unit order, scope, or the baseline architecture. Claude must **stop and raise** any proposed change, with the reason and the impact on later units, instead of applying it. When approved, update this file, [IMPLEMENTATION_SEQUENCE.md](IMPLEMENTATION_SEQUENCE.md) and [IMPLEMENTATION_STATUS.md](../progress/IMPLEMENTATION_STATUS.md) together so they stay consistent.

## 10. Post-MVP candidates (not scheduled)

Order from audit doc 15 §Phase 9+. Each is a **separate module** with its own scoping approval after the R1 pilot review. The backend items must exist first.

| Candidate | Must exist first | Notes |
|---|---|---|
| X-01 Accounts (read) | BC-B3, BC-B4 | Needs server-computed allocation/status |
| X-02 File status change / create file | BC-B1, BC-B2, BC-B6 | Always send explicit valid status; `PUT` is full-replace |
| X-03 Receipts write / TDS rate | BC-B1, BC-B4, BC-B6 | Money-creating |
| X-04 Create invoice | BC-B1, BC-B5, BC-B6; CA numbering confirmation | Money-creating |
| X-05 Reports / P&L (read-only) | none | |
| X-06 Compliance documents | BC-B7 | Upload via document picker |
| X-07 Banking views + tagging | BC-B3 | Mask account numbers |
| X-08 Tranches / approvals | Product decision on source of truth | Orig. phase 7; may reduce to read-only |
| X-09 Sub-commission | BC-B4 | |
| X-10 Push notifications | Device registry + event definitions | Deferred per A16 |
