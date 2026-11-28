# 13 — Final Architecture Decisions

> Supersedes 07 (stack/architecture) and 08 (backend change list) where they differ. Status values: **Approved recommendation** (I recommend and see no open question — still yours to veto), **Requires my approval** (real trade-off or business/security impact), **Requires further investigation**.
> Nothing here has been implemented.

## A. Mobile architecture decisions

| # | Decision | Final Recommendation | Reason | Alternatives Considered | Status |
|---|---|---|---|---|---|
| A1 | Repository strategy | **Separate repo** `dsa-mobile`; no monorepo move of DSA-Web; types copied + Zod-validated; no shared package yet | Brief asks for it; web repo has no workspace tooling; avoids touching production web build | Monorepo (invasive), shared npm package (premature) | Approved recommendation |
| A2 | Platform | React Native + **Expo (managed, EAS, development builds from day 1)**, newest stable SDK at Phase 1 start, pinned in the repo | Fast iteration, OTA, EAS; dev builds avoid Expo Go limits | Bare RN (no need identified) | Approved recommendation |
| A3 | Language | TypeScript `strict` | Matches web/backend | — | Approved recommendation |
| A4 | Navigation | **Expo Router** (tabs: Home · Files · Invoices · More); deep links `dsa://files/<id>`, `dsa://invoices/<id>` | File-based, deep links absent on web | React Navigation directly | Approved recommendation |
| A5 | API client | **Axios** (interceptors, upload progress, timeouts) behind per-feature endpoint modules | RN `fetch` lacks upload progress; 401-refresh interceptor is simple | fetch wrapper | Approved recommendation |
| A6 | Server state | **TanStack Query** (`useInfiniteQuery` for `/api/files`; persisted cache for read-only offline) | Matches paginated/read-heavy MVP | SWR, Redux Toolkit Query | Approved recommendation |
| A7 | Local state | **Zustand, minimal**: session + selected firm + UI prefs only | Axios interceptors need non-React access to the session | React Context only | Approved recommendation |
| A8 | Forms/validation | **React Hook Form + Zod**; Zod also parses API responses | One schema layer; MVP has few forms (login, filters); creation forms arrive in Phase 2 | Formik | Approved recommendation |
| A9 | Auth model | **Opaque bearer tokens**: short-lived access token + refresh token, both stored hashed in a new `sessions` table; revocation on logout/deactivate; password hashing via Node `crypto.scrypt`; login rate-limit | Lost-phone revocation matters; DB is already authoritative; no new dependency | Stateless JWT (no revocation without deny-list); cookies (poor fit) | **Requires my approval** |
| A10 | Token storage | `expo-secure-store` only; never AsyncStorage; wipe tokens + query cache + file cache on logout | Standard secure storage | — | Approved recommendation |
| A11 | Biometric unlock | Not in MVP | Adds scope; revisit after QA | `expo-local-authentication` in Phase 2 | Approved recommendation (deferred) |
| A12 | Mobile design system | Hand-port `tokens.css` → typed `tokens.ts` (1:1 names) + a script/test comparing values to the CSS; base components (Text, Button, Card, Badge, ListItem, Sheet, EmptyState, Skeleton); Inter if bundled via `expo-font`, else system font; ≥44/48 pt touch targets; Lucide icons (`lucide-react-native`); red/yellow/green payment semantics | Visual parity without copying web UI | Tailwind/NativeWind (new vocabulary), UI kit libraries | Approved recommendation |
| A13 | Money & logic | Thin client: display server values only; never compute GST/TDS/commission/allocations/numbering | Audit §Do-not-duplicate (04 §5) | — | Approved recommendation |
| A14 | File download & PDF viewing | Download with auth header via `expo-file-system` to cache → open/share through the OS viewer (`expo-sharing`); no in-app PDF renderer in MVP | `GET /invoices/:id/pdf` needs a header and is `attachment`; no extra native module; `Linking.openURL` cannot send headers | `react-native-pdf` in Phase 2; pdf.js in WebView (rejected: heavy, needs auth plumbing) | Approved recommendation |
| A15 | File upload | Not in MVP. Phase 2: `expo-document-picker`/`expo-image-picker` → multipart (`file` for compliance/commission). Statement upload stays desktop-first | Parser/Python dependency + 409/422 dialogs | — | Approved recommendation |
| A16 | Notifications | **Deferred** (not MVP, not Phase 2 planning until events are chosen). Eventual: `expo-notifications` + new device registry | No backend infrastructure; needs event definitions | In-app polling only | **Requires my approval** (confirm deferral) |
| A17 | Offline | Read-only cache of already-fetched lists/details (AsyncStorage persister, "last updated" label, offline banner). **No offline writes before BC-09 exists** | No idempotency/concurrency; money data | MMKV (needs dev build; speed not a bottleneck here), offline queue | Approved recommendation |
| A18 | Error handling | `AppError` normaliser (`{error}`/`{errors}`), generic message for 5xx, 401→refresh once→login, preserve 409/422 bodies, error reporting (Sentry-class) scrubbed of PII | Backend returns raw `err.message` on 500 | — | Approved recommendation (tool choice **Requires further investigation**) |
| A19 | Testing | Jest + jest-expo + RNTL (unit/component); MSW + recorded fixtures; **contract suite against a seeded staging/test backend**; Maestro E2E smoke; dependency + secret scan in CI | Catches envelope drift (02 §0) | Detox | Approved recommendation |
| A20 | Build/release | EAS Build profiles `development` / `preview` (staging API, internal) / `production`; EAS Update for JS-only fixes; **internal distribution first** (TestFlight/Play internal) | Internal staff app handling financial data | Public store launch | **Requires my approval** (distribution) |
| A21 | Environment config | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_ENV` only (public by definition); secrets in EAS | Bundle contents are readable | — | Approved recommendation |
| A22 | Network exposure | Public **HTTPS** hostname **only after** auth is live; staging first | Cellular access; ATS/cleartext rules | VPN-only (poor UX) | **Requires my approval** |
| A23 | Screen privacy | Block screenshots/app-switcher preview on financial screens (`expo-screen-capture`) | Lost-device/PII | — | Requires further investigation (UX trade-off) |
| A24 | Account-number display | Mask to last 4 in UI by default | Sensitive data | API-level masking (BC later) | Approved recommendation |

## B. Final backend change list

### B1. Reused as-is (no change)
`GET /api/health`; master data (`/api/products`, `/sales-members`, `/banks`, `/firms`, `/tax-rates`); `GET /api/files`, `/api/files/:id`; `GET /api/invoices/:id`, `/:id/pdf`, `/:id/remarks`; `GET /api/reports/*`, `GET /api/pnl`; compliance GETs; banking GETs; `POST /api/tax-rates/calculate`; all services and the schema.

### B2. Required **before mobile development** (blocking)
| ID | Change | Why blocking | Web impact |
|---|---|---|---|
| **BC-A1** | Real auth: `sessions` table, `POST /api/auth/login`, `/refresh`, `/logout`; token-verifying `authMiddleware`; enforced `requireSuperadmin`; login/logout audit events; login rate limit | Open API (R-01) | **Breaking**: web needs a login screen and `Authorization` header — one coordinated release |
| **BC-A2** | Credential provisioning: `users` credential column, Superadmin-only set/reset password endpoint, first-run bootstrap of the first Superadmin password (via env, not logged) | Users have no credentials today | Users screen gains a password action |
| **BC-A3** | Env loading (`dotenv` import or supervisor) + configurable `DSA_DB_PATH`/upload roots, cwd-independent | Needed for secrets, staging, isolated tests | none |
| **BC-A4** | Isolated test DB so `npm test` doesn't seed `data/dsa.db` | Needed to test BC-A1 safely and run contract tests | none |
| **BC-A5** | `GET /api/invoices` optional `page`/`limit`/`search` (absent params = current behaviour) | MVP invoice list must not download the table | none (additive) |
| **BC-A6** | Staging environment with seeded demo data (infra, not code) | No safe target for mobile builds | none |

### B3. New APIs genuinely required (beyond the above)
Only BC-A1/A2 (auth/credentials). **No `/clients`, no devices/push, no dashboard, no journey APIs are required for MVP.**

### B4. Required before the specific **Phase 2** features (not before MVP)
| ID | Change | Needed for |
|---|---|---|
| BC-B1 | `Idempotency-Key` on invoice/disbursement/credit/file POSTs | any money-creating or file-creating write |
| BC-B2 | Optimistic concurrency (`updated_at`/`If-Match`) on `PUT /files/:id`, `PUT /accounts/:invoiceId`; status-only patch endpoint preferred over full-replace PUT | file edit/status change |
| BC-B3 | Pagination/search on `/api/accounts`, `/api/disbursements` | accounts, tranches |
| BC-B4 | Server-computed receivable allocation/record status/commission amounts (move logic from `receivables.ts`, `commission.ts`, `computeRecordStatus`) with tests | accounts, receipts, sub-commission |
| BC-B5 | Error status hygiene (`POST /invoices` 400-for-all; generic 5xx text) | creation flows |
| BC-B6 | Audit coverage for invoice/credit/ledger/disbursement/approval events | any write |
| BC-B7 | Role matrix for Team vs Superadmin + (if decided) scoping | Team-user rollout |

### B5. Deferred (not needed until a feature is approved)
Dashboard metrics reconciliation (TDS rule owner must decide 2/10 vs 194H); device registry/push; `/api/clients`; minimum-app-version endpoint (recommended before store release, cheap); inline PDF disposition; file-journey persistence; Telecalling; money migration to paise; numbered migrations; CORS (only if Expo Web); account-number masking at API level; status-CHECK alignment (web already sends valid statuses; mobile obeys the 12 `VALID_FILE_STATUSES`).

### B6. Must not be duplicated in mobile
GST/TDS calculation; invoice numbering; file-ID generation; disbursement cap vs sanction; invoice snapshot & PDF; statement parsing/duplicate/continuity/ref codes; invoice↔transaction linking; P&L/GST/TDS aggregation; compliance validation; approval transitions; receivable allocation and commission math (until moved server-side, mobile **does not show** them).

## C. Open decisions that need you (summary; details in 16)
| ID | Question | My recommendation |
|---|---|---|
| D-01 | Auth model A9 | Opaque access+refresh tokens |
| D-02 | Team vs Superadmin access scope | Parity first, enforce roles; scope later |
| D-04/A22 | Public HTTPS after auth | Yes, staging first |
| D-08/A20 | Internal distribution first | Yes |
| D-10 | Ship web login together with API auth | Yes — no safe partial state |
| A16 | Notifications deferred | Yes |
| MVP read-only (14) | Accept a read-only first release | Yes |
| TDS rule | Which rule is correct (`tds_rate` 2/10 vs `194H`) | Finance owner decides; blocks dashboard/accounts parity |
