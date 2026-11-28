# DSA-Mobile — Module Development Process (Mandatory)

> **Status:** Authoritative. Applies to **every unit** in [IMPLEMENTATION_SEQUENCE.md](../roadmap/IMPLEMENTATION_SEQUENCE.md) — foundation phases, backend prerequisites, shared infrastructure, feature modules, integration, testing and release — referred to below as a "module" or "unit".
> **Last updated:** 2026-11-26

## 1. Principles
1. **One module at a time.** Exactly one unit is active. Nothing is started "in passing".
2. **Nothing is built before it is approved.** Implementation begins only after the owner approves the plan and acceptance criteria.
3. **Only the approved scope is implemented.** No extras, no "while I'm here" changes.
4. **Evidence over assertion.** A step is complete when its evidence exists, not when it is believed to work.
5. **Stop at gates.** At each gate Claude stops, reports, and waits.
6. **The owner starts every module.** Claude never starts the next module, including its analysis, on its own initiative.

## 2. Lifecycle overview

| # | Step | Status during step | Output | Gate |
|---|---|---|---|---|
| 1 | Analyze existing functionality | Analysis | `ANALYSIS.md` (part 1) | |
| 2 | Analyze backend APIs and dependencies | Analysis | `ANALYSIS.md` (part 2) | |
| 3 | Document requirements | Planning | `REQUIREMENTS.md` | |
| 4 | Prepare module plan | Planning | `PLAN.md` | |
| 5 | Define acceptance criteria | Planning | `ACCEPTANCE_CRITERIA.md` | |
| 6 | Obtain owner approval | **Awaiting Approval** | Approval recorded | **Gate A** |
| 7 | Implement only the approved scope | Implementation | Code, tests | |
| 8 | Test | Testing | `TEST_REPORT.md` | |
| 9 | Verify | Verification | `VERIFICATION_REPORT.md` | |
| 10 | Fix issues | Implementation → Testing | Fixes, updated reports | |
| 11 | Regression testing | Testing | Regression results in `TEST_REPORT.md` | |
| 12 | Update documentation | Verification | Updated docs | |
| 13 | Generate completion report | Verification | `COMPLETION_REPORT.md` | |
| 14 | **Stop and wait for owner approval** | **Awaiting Approval** → Completed | Approval recorded | **Gate B** |

All module documents live in `docs/modules/<UNIT-ID>/` (for example `docs/modules/MOD-01/`). The status tracker [IMPLEMENTATION_STATUS.md](../progress/IMPLEMENTATION_STATUS.md) is updated at every transition.

## 3. Step details

### Step 1 — Analyze existing functionality
**Purpose:** Understand what the web app and backend do today for this module.
**Do:**
- Read the relevant web code in the DSA-Web repository (read-only) and the relevant audit documents (02, 04, 05, 06, 13, 14).
- Describe actual behaviour: screens, inputs, filters, states, edge cases, rules enforced server-side versus client-side.
- Mark every statement as **verified** (seen in code/running system) or **assumed/unknown**. Do not guess.
**Output:** `ANALYSIS.md` part 1. Contains: current behaviour, source references, gaps, unknowns.

### Step 2 — Analyze backend APIs and dependencies
**Do:**
- List every endpoint the module uses: method, path, parameters, auth/role, request and response envelope, error responses, limits.
- Verify against the running **staging** API where available, never production, and never with real data. Record sample responses (demo data only).
- List dependencies: other modules, shared infrastructure, backend changes (BC-xx), decisions (D-xx), environment needs.
- Identify any logic the mobile client must **not** duplicate (audit 13 §B6).
**Output:** `ANALYSIS.md` part 2. Contains: endpoint table, sample payloads, dependency table, blockers.
**If a blocking dependency is unmet:** set the module to **Blocked**, report, and wait. Do not work around it.

### Step 3 — Document requirements
**Do:** Convert the analysis into numbered requirements (`R-01`, `R-02`, …), each traceable to the audit, an owner decision, or observed web/backend behaviour.
**Rules:**
- **Do not invent requirements.** If something is unclear, record it as an open question for the owner.
- State explicitly what is **out of scope**.
- Include non-functional requirements that apply (security, performance, accessibility) only where the roadmap, audit or owner has stated them.
**Output:** `REQUIREMENTS.md`.

### Step 4 — Prepare module plan
**Do:** Describe how the requirements will be met: screens and routes, components, hooks, endpoint modules, schemas, state, files to be created or changed, tests to be written, risks, and the order of work.
**Rules:**
- The plan must name every shared-infrastructure file it will touch. Changing approved shared infrastructure is a scope change (§5).
- The plan must respect the approved architecture (see `CLAUDE.md`). Any deviation is **raised as a discussion**, not planned silently.
- No calendar estimates are required; none may be invented.
**Output:** `PLAN.md`.

### Step 5 — Define acceptance criteria
**Do:**
- Carry forward **all** baseline acceptance criteria from [IMPLEMENTATION_SEQUENCE.md](../roadmap/IMPLEMENTATION_SEQUENCE.md) for this unit.
- Add specific, testable criteria. Each criterion states: what is checked, how (automated test or manual verification), and the expected result.
- Map each criterion to the requirement(s) it proves and the test/verification that proves it.
**Output:** `ACCEPTANCE_CRITERIA.md`, containing a traceability table: Requirement → Criterion → Test/Verification method.

### Step 6 — Obtain approval (**Gate A**)
**Do:** Present a summary of the analysis, requirements, plan, acceptance criteria, open questions, risks and the exact list of what will **not** be done. Set status to **Awaiting Approval**. **Stop.**
**Gate A is passed only when the owner explicitly approves in chat.** Silence, a previous approval for another module, or approval of a similar plan does not count. If the owner requests changes, return to the relevant step and re-present.
**Record:** date, approver, approved version of the documents, any conditions.

### Step 7 — Implement only the approved scope
**Do:**
- Re-read the approved `REQUIREMENTS.md`, `PLAN.md` and `ACCEPTANCE_CRITERIA.md` immediately before starting.
- Implement exactly what was approved, following the standards in `CLAUDE.md`.
- Write tests alongside the code.
**Do not:** add features, refactor unrelated code, change shared infrastructure beyond the plan, upgrade dependencies not in the plan, or touch later modules.
**On discovering something unplanned:** follow §5 (scope change). Stop; do not absorb it.

### Step 8 — Test
**Do:** Execute the automated tests defined in [TESTING_AND_VERIFICATION.md](TESTING_AND_VERIFICATION.md) (typecheck, lint, unit, component, API-contract, integration as applicable). **Actually run them.** Record commands, results, and failures.
**Output:** `TEST_REPORT.md`, with real output/summary, not expectations.

### Step 9 — Verify
**Do:** Perform the manual verification defined for the module on real devices/emulators against the **staging** backend: walk each acceptance criterion; check API behaviour against the web app where the criteria require parity; check loading, empty, error, offline and navigation behaviour.
**Output:** `VERIFICATION_REPORT.md`, with a pass/fail per criterion and evidence (screenshots, logs, comparison tables).
Anything that could not be executed (for example no physical device available) is recorded as **Not verified** with the reason. It is never reported as passed.

### Step 10 — Fix issues
**Do:** Log every defect found (ID, description, severity, how found, status). Fix defects that are within the approved scope. Re-run the affected tests and verifications.
**Rules:** A defect outside the approved scope, or requiring a change to the architecture, shared infrastructure, or backend, is escalated per §5. Unresolved defects need explicit owner acceptance in the completion report.

### Step 11 — Regression testing
**Do:** Run the full automated suite (all earlier approved modules included) and re-verify the manual regression checklist for prior approved modules affected by this one (at minimum: navigation shell, authentication/logout wipe, API layer). Record results.
**Rule:** A regression in a previously approved module is a defect in the current module until fixed or explicitly accepted by the owner.
**Output:** Regression results in `TEST_REPORT.md`, and a `REGRESSION_CHECKLIST.md` for this unit (short manual checks later units must re-run).

### Step 12 — Update documentation
**Do:** Update every document made inaccurate by this module's work: module docs, [IMPLEMENTATION_STATUS.md](../progress/IMPLEMENTATION_STATUS.md), README/setup notes, fixtures documentation, endpoint notes. Do **not** edit documents under `docs/reference/`.

### Step 13 — Generate completion report
**Output:** `COMPLETION_REPORT.md` following the structure in §6.

### Step 14 — Stop and wait (**Gate B**)
**Do:** Present the completion report. Set the module status to **Completed** only when the [Definition of Done](DEFINITION_OF_DONE.md) is demonstrably met; otherwise state what is not met. **Stop.** Do not start, analyse, plan, or scaffold the next module.
**Gate B is passed only when the owner explicitly approves completion in chat.** On approval, the status becomes **Approved**.
After Gate B, the owner must separately and explicitly instruct which unit to start next. Claude may *name* the next unit in the sequence and its prerequisite status; it may not begin work on it.

## 4. Approval gates — how they work

| Gate | When | Authorises | Required from Claude | Required from owner |
|---|---|---|---|---|
| **Start instruction** | Before step 1 | Beginning analysis of one named unit | Confirm all prerequisites are Approved/met; state any that are not | Explicit instruction naming the unit |
| **Gate A — Plan approval** | After step 5 | Implementation of the **approved scope only** | Analysis, requirements, plan, acceptance criteria, risks, open questions | Explicit approval (or requested changes) |
| **Gate B — Completion approval** | After step 13 | Marking the unit Approved; counts as a satisfied prerequisite for later units | Completion report; Definition of Done evidence | Explicit approval (or requested fixes) |

Additional sign-offs listed per unit in the sequence document (for example design review, security review, finance spot-check) are **conditions of Gate B**: they must be evidenced in the completion report before the owner is asked to approve.

Rules for all gates:
- Approval is **per unit, per gate, per version**. It does not carry over.
- If the approved documents change after Gate A, the changed items must be re-approved.
- If the owner rejects a gate, the unit returns to the step the owner names; status is updated accordingly.
- Claude never marks a unit **Approved** itself.

## 5. Scope control and escalation

Stop and raise with the owner — do not proceed — when any of these occurs:
1. A requirement not in the approved scope appears necessary.
2. An approved acceptance criterion cannot be met as written.
3. Implementation would change approved architecture, shared infrastructure (F2/S1/S2), or the roadmap.
4. A backend change or a DSA-Web repository change is needed.
5. A prerequisite or decision turns out to be unmet or wrong.
6. The audit and the observed behaviour disagree.
7. A defect or risk with Critical/High impact is found.

The report states: what was found, why it matters, options with trade-offs, and a recommendation. Work on the affected area is paused (status **Blocked** if it cannot continue). Approved changes are recorded in the module documents and, if they affect other units, in the roadmap, sequence and status tracker.

## 6. Completion report structure (`COMPLETION_REPORT.md`)

1. Unit ID, name, dates.
2. Approved scope vs delivered scope (must match; list any differences and why).
3. Acceptance criteria table: criterion → result → evidence link.
4. Automated test summary: commands run, counts, pass/fail, coverage notes.
5. Manual verification summary: devices/OS/API environment used, results.
6. API integration verification (endpoints exercised, environment, parity comparisons).
7. Regression results (automated and manual).
8. Defects: found / fixed / open, with severity; open items awaiting owner decision.
9. Deviations from plan and approved scope changes.
10. Documentation updated (list).
11. Definition of Done checklist with evidence for each item.
12. Known limitations and items **Not verified** with reasons.
13. Recommended next unit per the sequence, and its prerequisite status — **stated, not started**.
14. Request for owner decision.

## 7. Module statuses

| Status | Meaning |
|---|---|
| Not Started | No work has begun. |
| Analysis | Steps 1–2 in progress. |
| Planning | Steps 3–5 in progress. |
| Awaiting Approval | Waiting for the owner at Gate A or Gate B. The tracker states which. |
| Implementation | Step 7 (and fixes in step 10) in progress. |
| Testing | Steps 8 and 11 in progress. |
| Verification | Steps 9, 12 and 13 in progress. |
| Blocked | Cannot proceed; reason and needed decision recorded. |
| Completed | Definition of Done met and completion report delivered; awaiting owner approval at Gate B. |
| Approved | Owner approved at Gate B. Only this status satisfies a later unit's prerequisite. |

Normal flow: Not Started → Analysis → Planning → Awaiting Approval (Gate A) → Implementation → Testing → Verification → (back to Implementation/Testing for fixes) → Awaiting Approval (Gate B) / Completed → Approved.

## 7a. Owner-authorised exception: the Mobile Foundation
By owner directive (2026-11-26) the **Mobile Foundation (F1, F2, F3)** runs as **one phase**: no Gate A pause, no pauses between tasks, one analysis/plan/report set, and a single completion report that the owner reviews afterwards. Industry-standard choices for minor details are made and documented. This exception covers the foundation only; it does not extend to MOD-TC or any later unit, which use the full lifecycle and both gates.

## 8. Backend-prerequisite units (BT-n) and the DSA-Web repository
BT units are executed in the DSA-Web repository and environments. The same lifecycle applies (analysis, requirements, plan, acceptance, Gate A, implementation, tests, verification, report, Gate B), with documents kept under `docs/modules/BT-n/` in this repository for traceability. Claude changes the DSA-Web repository only in a session the owner explicitly opens for that purpose. Production environments are never changed without a separate explicit owner instruction.
