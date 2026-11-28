# 16 — Implementation Readiness Checklist

> Everything below must be approved or completed **before the separate mobile repository is created**. Items are unchecked because nothing has been approved yet. Owner column suggests who answers; "You" = you as the decision maker.

## 1. Approvals

| ☐ | Item | Reference | Owner |
|---|---|---|---|
| ☐ | Architecture approved (separate repo, Expo managed + dev builds, thin client) | 13 A1–A3, A13 | You |
| ☐ | Technology stack approved (Expo Router, Axios, TanStack Query, Zustand-minimal, RHF+Zod, SecureStore) | 13 A4–A10 | You |
| ☐ | **Authentication strategy approved** (opaque access+refresh, sessions table, scrypt, rate limit) | 13 A9, BC-A1/A2 | You + backend owner |
| ☐ | Team vs Superadmin access scope decided (parity + enforcement for now) | D-02 | You |
| ☐ | Web login released together with API auth (no partial state) | D-10 | You |
| ☐ | Network exposure: public HTTPS after auth, staging first | A22 | You + infra owner |
| ☐ | Distribution: internal first | A20 | You |
| ☐ | Notifications deferred | A16 | You |
| ☐ | **Mobile MVP finalised** — read-only first release accepted | 14 | You |
| ☐ | TDS rule owner named (2/10 `tds_rate` vs `194H`) | 12 C4 | Finance owner |

## 2. API requirements
| ☐ | Item |
|---|---|
| ☐ | MVP endpoint list (14 §1) confirmed; sample responses to be recorded on staging (Phase 4) |
| ☐ | Backend blocking changes BC-A1…A6 identified and accepted (13 §B2) |
| ☐ | Phase-2 backend prerequisites BC-B1…B7 acknowledged as later gates |
| ☐ | Statement: mobile always sends an explicit valid `status`; no reliance on server default |

## 3. Environments & accounts
| ☐ | Item | Owner |
|---|---|---|
| ☐ | Staging server + domain + TLS with **seeded demo data only** (no production data) | Infra owner |
| ☐ | Production topology verified read-only by owner (proxy body limit ≥15 MB, timeouts, TLS, firewall, server timezone, backup schedule) | Infra owner |
| ☐ | Repo privacy confirmed; committed `banking statements/*.pdf` assessed (real or sample) and purge plan if real | You / repo owner |
| ☐ | Apple Developer, Google Play, Expo/EAS accounts available | You |
| ☐ | Error-reporting tool chosen (Sentry-class), PII scrubbing agreed | You |

## 4. Repository strategy & development environment
| ☐ | Item |
|---|---|
| ☐ | Repo name/host/branch policy/CI provider decided (`dsa-mobile`, PR-required CI) |
| ☐ | Node LTS and package manager chosen; Expo SDK version selected and recorded |
| ☐ | Dev machines: Android Studio/emulator, Xcode (macOS needed for local iOS builds, otherwise EAS cloud) , physical test devices (iOS + Android) |
| ☐ | Local backend for developers runs from a **seeded demo DB** (`npm run seed:demo` exists; never production data) — path override needs BC-A3 |
| ☐ | Coding standards: strict TS, lint rules, folder layout (07 §3) |

## 5. Design system mapping
| ☐ | Item |
|---|---|
| ☐ | `tokens.css` → `tokens.ts` mapping approved (names 1:1, parity test) |
| ☐ | Font decision (bundle Inter vs system), icon set (`lucide-react-native`), touch-target minimums |
| ☐ | Status-colour semantics (red/yellow/green) and badge mapping confirmed with design/finance |
| ☐ | Dark mode: in or out for MVP (recommend: out) |

## 6. Testing & security requirements
| ☐ | Item |
|---|---|
| ☐ | Testing strategy approved (A19): unit, component, contract vs staging, Maestro smoke |
| ☐ | Security requirements agreed: HTTPS only; SecureStore only; no secrets in bundle; cache/PDF wipe on logout; no tokens/PII in logs; masked account numbers; dependency + secret scanning in CI |
| ☐ | Screenshot-protection decision (A23) |
| ☐ | Backend security tests defined for BC-A1 (401/403 matrix, refresh/revocation, rate limit, deactivated user) |
| ☐ | Backup taken and restore rehearsed before auth release |

## 7. Phase 1 acceptance criteria (defined now, checked at Phase 1 exit)
1. Separate repo exists with CI that blocks merge on typecheck, lint and tests.
2. Expo SDK pinned; `app.config.ts` + `eas.json` with `development`, `preview` (staging), `production` profiles; **no production URL in non-production profiles**.
3. Development builds install and launch on at least one iOS and one Android device/emulator to a placeholder screen.
4. `EXPO_PUBLIC_API_URL` read from config; the app shows the active environment label in non-production builds.
5. Expo Router skeleton with tabs Home · Files · Invoices · More and an auth route group (placeholders only).
6. Jest + RNTL run with at least one passing test; secret scan job present.
7. README documents setup, env variables, and the "no production data in dev" rule.
8. No feature code, no auth implementation, no API calls beyond an optional `/api/health` probe.

## 8. Readiness status (as of this review)
| Area | Status |
|---|---|
| Audit & validation | Complete ([12](12_AUDIT_REVIEW_AND_VALIDATION.md)) |
| Architecture decisions | Drafted; **9 items await your approval** (13) |
| MVP scope | Drafted; awaiting approval of read-only MVP |
| Backend blocking work | Identified (BC-A1…A6); **not started** |
| Environments/accounts | **Unknown** — none verified |
| **Overall** | **Not ready to create the mobile repository** until sections 1–3 are ticked |
