# DSA-Mobile — Definition of Done

> **Status:** Authoritative. Applies to every unit in [IMPLEMENTATION_SEQUENCE.md](../roadmap/IMPLEMENTATION_SEQUENCE.md).
> **Last updated:** 2026-11-26

A module **cannot be marked Completed** until **every** item below is true **and evidenced** in its `COMPLETION_REPORT.md`. A module **cannot be marked Approved** except by the owner, in chat, at Gate B. "Almost done" is not done.

## Checklist

| # | Criterion | Evidence required |
|---|---|---|
| 1 | **Approved requirements are implemented.** Every requirement in the Gate-A-approved `REQUIREMENTS.md` is delivered; nothing outside the approved scope was added. | Requirements → implementation traceability; diff summary showing no out-of-scope files |
| 2 | **Acceptance criteria are verified.** Every criterion in the approved `ACCEPTANCE_CRITERIA.md`, including all baseline criteria from the sequence document, has a recorded pass. | Criteria table with result and evidence per row |
| 3 | **Tests have actually been executed.** All automated tests defined for the module were run, after the final code change, with results recorded. Not merely written. | Executed commands, output summary, CI link; run is after the last change |
| 4 | **Identified issues are resolved or explicitly approved.** Every defect is fixed, or the owner has explicitly accepted it in writing. No Critical or High defect is open without owner acceptance. | Defect log with status; owner acceptance quoted |
| 5 | **API integration is verified.** Endpoints used were exercised against the staging backend; envelopes, parameters, errors and limits behave as documented; contract tests pass. (If the module has no API use, state so.) | Endpoint table with environment and results |
| 6 | **UI behaviour is verified.** Manual verification on iOS and Android covering loading, empty, error, offline and navigation behaviour, plus the module's visual states. (Non-UI units: state N/A.) | Verification report with device/OS/build and screenshots |
| 7 | **Regression testing is completed.** Full automated suite passes; manual regression checklist for earlier Approved units passes. | Regression results in the test report |
| 8 | **Documentation is updated.** Module documents, `IMPLEMENTATION_STATUS.md`, setup/README notes and any other document made stale are current. Reference audit documents are untouched. | List of updated files |
| 9 | **Completion report is produced** following the structure in the process document. | `COMPLETION_REPORT.md` |
| 10 | **Owner approval is obtained** at Gate B, explicitly, for this unit. | Approval recorded in the status tracker with date |

## Additional required items

| # | Criterion |
|---|---|
| 11 | Baseline gate passes: typecheck, lint, tests, secret scan, dependency scan (once F1 exists). |
| 12 | Security rules hold: no tokens/PII in logs; no secrets committed; no production data used. |
| 13 | Unit-specific additional sign-offs listed in the sequence document are evidenced (for example design review, security review, finance spot-check, product walkthrough). |
| 14 | Items **Not verified** are listed with reasons and either accepted by the owner or resolved. |
| 15 | The next unit has **not** been started. |

## Not acceptable as evidence
- Statements such as "should work", "tests would pass", "implemented as planned".
- Tests that were written but not run, or run before the last change.
- Skipped or deleted tests.
- Verification on production or with real client data.
- Self-approval by Claude.
- Approval of a different unit, or of the plan (Gate A), as approval of completion.

## Completing a unit — sequence of events
1. Definition of Done checklist filled in with evidence → status **Completed**, completion report delivered.
2. Owner reviews → approves (status **Approved**) or requests changes (status returns to **Implementation**, **Testing** or **Verification**, as named).
3. Tracker updated. Claude stops. Owner instructs the next unit.
