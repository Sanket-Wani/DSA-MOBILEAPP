# 03 — Authentication & Security Audit

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Tags: **[V]** verified, **[I]** inferred, **[R]** risk, **[Rec]** recommendation, **[U]** unknown.

## 1. Headline finding [V]

**The application currently has no authentication.** Commit `599ee90` ("… login removed") deleted it. Every request to any `/api` route — including user management, file deletion, invoice PDFs, bank statement upload and download of tax filings — executes as the first active Superadmin.

Evidence:

```ts
// server/middleware/authMiddleware.ts
export function authMiddleware(req, _res, next) {
  if (!req.path.startsWith('/api')) return next();
  const user = db.prepare("SELECT id, email, full_name, role FROM users WHERE role = 'Superadmin' AND COALESCE(is_active, 1) = 1 ORDER BY id LIMIT 1").get();
  req.user = user ?? { id: 1, email: 'admin', full_name: 'Admin', role: 'Superadmin' };
  next();
}
export function requireSuperadmin(_req, _res, next) { next(); }   // no-op
```

- `server/app.ts` mounts it globally (`app.use(authMiddleware)`) and `requireSuperadmin` on `/api/users`, `/api/settings`, `/api/files/eligible|DELETE|approve|reject` — all of which therefore protect nothing.
- `server/db.ts` drops the legacy `users.password_hash` column on boot (`ALTER TABLE users DROP COLUMN password_hash`). The `users` table (`schema.sql`) has **no credential column at all**.
- `routes/auth.ts` has a single handler, `GET /api/auth/me`, returning `req.user`.
- `src/context/AuthContext.tsx` just calls `/api/auth/me` and exposes `isSuperadmin`. `src/api/client.ts` never sends an `Authorization` header or cookie.
- `README.md` says: "There is no login or password: every request acts as the first active Superadmin, so only run this where access is otherwise restricted."

**Stale documentation [V]:** `docs/PRODUCTION_AUDIT.md` (§2 C1–C3, §3, §6) describes `POST /api/auth/login`, scrypt hashes, HMAC-signed 12-hour tokens, login throttling, `npm run reset-password`, `SESSION_SECRET`, and `tests/security.test.ts`. None of these exist in the current code (`package.json` has no such script; `tests/` has no `security.test.ts`; grep finds no scrypt/HMAC/token code). The README's "Default Credentials & Role Switching" section is likewise obsolete. The git history may contain the earlier implementation **[U: not inspected — would be a source to reuse but must be reviewed, not assumed]**.

## 2. Authentication capability matrix

| Capability | Exists today? | Evidence |
|---|---|---|
| Login / logout | No | no route; `routes/auth.ts` |
| Password storage / hashing | No | column dropped in `db.ts`; no hashing code |
| Session / token issuance | No | — |
| Token expiry / refresh | No | — |
| Cookies | No | no `Set-Cookie`, no cookie middleware |
| Auth middleware | Pseudo (impersonation) | `authMiddleware.ts` |
| Role model | Data only: `users.role ∈ {Superadmin, Team}` | `schema.sql`, `types/index.ts` |
| Role enforcement (server) | Present in code, **ineffective**: `requireSuperadmin` no-op; `complianceService.setVerified/deleteDocument` check `actor.role`, but the actor is always Superadmin | `complianceService.ts` |
| Role enforcement (UI) | Yes: `Sidebar`/`App.tsx` hide Users/Settings for non-Superadmin; but `user` is always the Superadmin, so nothing is ever hidden | `App.tsx`, `Sidebar.tsx` |
| Per-record authorization | No | all queries are global |
| Account deactivation | Data flag `is_active`; only affects *which* user is impersonated | `users.ts`, `authMiddleware.ts` |
| Brute-force throttling | No | — |
| Audit trail attribution | Records `req.user.id` — always the same Superadmin, so attribution is meaningless | `audit.ts` |

## 3. API & transport security [V]

| Control | Status | Evidence / note |
|---|---|---|
| TLS | Not handled by the app. HSTS header (`max-age=15552000`) is sent when `NODE_ENV=production`, which implies HTTPS is expected at a proxy; TLS config itself is **[U]** (not in repo) | `server/app.ts` |
| CORS | No CORS middleware (`cors` package unused). Browsers only work same-origin; **native React Native requests ignore CORS**; Expo Web would need CORS | grep |
| CSP / XFO / nosniff | Set on every response; irrelevant to native clients | `app.ts` |
| Rate limiting | None | — |
| Input validation | Hand-written, uneven (see [02](02_BACKEND_API_INVENTORY.md) §0); parameterised SQL everywhere (no string-concatenated user input found in the routes read) | routes |
| Error leakage | Route `catch` blocks return `err.message` for 500s regardless of `NODE_ENV` | routes |
| Dynamic SQL | `commissions.ts` builds `UPDATE … SET ${sets.join(', ')}` from a fixed whitelist of column names (not user input) — safe as written | `commissions.ts:107–165` |
| Request size limits | JSON 1 MB; uploads 10–15 MB | `app.ts`, routes |
| Secrets in repo | None observed in tracked source. Seed files contain GSTINs/account-number-like values (`seed.ts`) **[U: real vs fake not determined]** | `server/seed.ts` |

## 4. File access security [V]

| Area | Control | Gap |
|---|---|---|
| Commission files | extension allow-list (`.pdf/.png/.jpg/.jpeg`), random filenames, path confined to `uploads/commission-invoices` before serving | no auth |
| Compliance PDFs | `%PDF` magic-byte check, size cap, storage path from DB (`COMPLIANCE_STORAGE_ROOT` + `storage_path`) | no auth; at-rest unencrypted |
| Bank statements | `fileFilter` PDF-only, random name in `uploads/temp`; temp file removed on failure | no auth; statements contain highly sensitive financial data; parsed by an external Python process |
| Invoice PDFs | generated on demand | no auth |
| Static `dist/` | long-cache immutable assets; `index.html` no-cache | n/a |

`.gitignore` excludes `uploads/`, `data/*.db`, `data/backups/`, `.env*` [V]. However `banking statements/*.pdf` **are tracked** (5 PDFs) — contents **[U]**, flagged by `docs/PRODUCTION_AUDIT.md` P1-1; see R-03.

## 5. Sensitive information handling

- Data classes present: client GSTIN/PAN-like fields, client contact details, firm bank account numbers/IFSC (`firms`, `receiving_bank_accounts`, `banking_accounts`), full bank transaction history, tax filings. **[V]**
- `GET /api/firms` returns firm bank details to any caller; `GET /api/banking/accounts` returns full account numbers (no masking) **[V]**.
- No field-level encryption; SQLite file and `uploads/` are plaintext at rest **[V]**.
- Audit log (`audit_log`) records only: `file_deleted`, `user_created/deleted/activated/deactivated`, `bank_added/edited/deleted`, `compliance_verified/unverified/deleted` **[V]**; invoice creation, ledger edits, credits, disbursements, statement uploads and approvals are **not** audited.

## 6. React Native compatibility assessment

| Existing element | Directly reusable? | Why |
|---|---|---|
| JSON-over-HTTP API, REST routes | **Yes** | stateless, no browser-specific dependency |
| Bearer-token style auth | n/a — **missing** | nothing to reuse |
| Cookie/session auth | Not recommended | RN has no browser cookie jar semantics by default; the app doesn't use cookies anyway |
| `GET /api/auth/me` | Reusable as "current user" once real auth exists | currently returns an impersonated user |
| Role field (`Superadmin`/`Team`) | Reusable as the authorization model | needs real enforcement |
| `Content-Disposition` + binary PDF responses | Reusable with native download APIs | needs auth header on request (see [07](07_RECOMMENDED_MOBILE_ARCHITECTURE.md) §8) |
| CORS posture | Neutral for native; blocks Expo Web | add allow-list only if Expo Web is a target |
| CSP/XFO headers | Irrelevant to native | — |
| Web `fetch` wrapper (`apiRequest`) | Logic reusable as a design, code not (uses `window`, `RequestInit` + relative URLs) | needs base URL and token injection |
| `localStorage` token (earlier design per stale doc) | No | use `expo-secure-store` |

### What can be reused directly / needs modification / is missing

| Bucket | Items |
|---|---|
| **Reuse as-is** | user/role data model; `is_active` flag semantics; `audit()` helper; `/api/health` for connectivity checks |
| **Reuse with modification** | `authMiddleware` (must verify a bearer token instead of impersonating); `requireSuperadmin` (must enforce); `/api/auth/me` (return the *token's* user); `complianceService` role checks (become effective once the actor is real); `audit` calls (extend coverage) |
| **Missing** | credential storage (hash + salt), `POST /api/auth/login`, logout/revoke, token issue/verify/expiry/refresh, rate limiting / lockout, password change/reset flow, device/session tracking, per-record authorization policy, secret management (signing key), HTTPS enforcement, push-device registration |

## 7. Recommendations (to be decided — see [10](10_RISKS_GAPS_AND_DECISIONS.md) D-01…D-03)

1. **[Rec] Treat authentication as a backend prerequisite, not a mobile task.** Nothing may be shipped to a phone while the API is open to any caller. This fix benefits the web app too (it must then send credentials — a coordinated change to `src/api/client.ts`, `AuthContext.tsx`, and a login screen).
2. **[Rec] Token model (decision D-01).** Preferred: server-issued **opaque bearer tokens** persisted in a new `sessions` table (hashed token, user, device label, expiry, revoked_at) with a short-lived access token + longer refresh token. Reason: lost/stolen phones require server-side revocation, and the database is already the source of truth. Alternative: signed JWTs (stateless, simpler, but revocation needs a deny-list). Either way the signing/secret material must come from env, which means fixing the unused-`dotenv` situation (R-12).
3. **[Rec] Password hashing** with Node's built-in `crypto.scrypt` (no new dependency) or `argon2`; add lockout/rate-limit on the login route.
4. **[Rec] Mobile storage:** `expo-secure-store` for refresh/access tokens; never AsyncStorage.
5. **[Rec] Enforce roles on the server** (`requireSuperadmin`, per-route role matrix) and add a login-aware audit trail; decide whether Team users need firm- or ownership-scoped access (decision D-02).
6. **[Rec] HTTPS only**; reject cleartext in production builds (iOS ATS / Android `usesCleartextTraffic=false` are defaults you should not weaken).
7. **[Rec] Mask account numbers** in list responses for mobile roles where full numbers are not needed (decision D-03).

No security conclusion in this document is made without a cited code location; items marked **[U]** require verification outside the repository (e.g., production proxy, TLS, firewall).
