# 09 — Infrastructure & Deployment Audit

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). Scope: **only what the repository represents**. The live DigitalOcean server was not accessed, probed or modified. Anything about the live environment is **[U] Unknown / Requires Verification**.

## 1. What the repository says about deployment [V]

| Item | In repo? | Detail |
|---|---|---|
| Dockerfile / compose | **No** | — |
| nginx / Caddy / Apache config | **No** | `docs/PRODUCTION_AUDIT.md` merely recommends "Caddy/nginx" |
| Process manager (PM2 / systemd) | **No** | `npm start` = `tsx server/index.ts` |
| CI/CD (`.github/`, other) | **No** | `docs/PRODUCTION_AUDIT.md` P3-17: no CI, lint or monitoring |
| Deploy scripts | **No** | `.gitignore` excludes `deploy.py` (it exists locally for someone, not versioned) |
| Env template | Yes | `.env.example`: `NODE_ENV`, `PORT=5001`, `TRUST_PROXY`, `BACKUP_DIR`, `BACKUP_KEEP` |
| Backup script | Yes | `scripts/backup_db.ts` |
| Production run mode | Yes (code) | `NODE_ENV=production` enables HSTS header and masks 5xx messages in the central handler; Express serves `dist/` with 1-year immutable caching |

**Inference [I]:** deployment is "one Node process on one VM": build the SPA (`npm run build` → `dist/`), run `npm start` behind a TLS-terminating proxy with `TRUST_PROXY` set, SQLite file and `uploads/` on the VM's disk. The actual proxy, firewall, domain, certificate, process supervision and OS user are **[U]**.

```mermaid
flowchart LR
  Web["Web browsers"] --> Edge
  Mob["Future mobile app"] --> Edge
  subgraph "DigitalOcean (as inferred — verify)"
    Edge["TLS reverse proxy (unknown product)"] --> Node["Node: tsx server/index.ts :5001<br/>API + dist/ static"]
    Node --> DB[("data/dsa.db (+WAL/SHM)")]
    Node --> UP[("uploads/")]
    Node --> Py["python3 + pdfplumber/pymupdf"]
    Cron["backups? (unknown)"] -.-> DB
  end
```

## 2. Backend hosting requirements [V]

| Requirement | Evidence |
|---|---|
| Node.js ≥ 18 (README: 18+ or 22 LTS) | `README.md` |
| Native build/prebuilt binary for `better-sqlite3` | `package.json` |
| Writable `data/` and `uploads/` (`temp`, `compliance`, `commission-invoices`) under the process **working directory** | `db.ts`, `banking.ts`, `commissions.ts`, `complianceService.ts` |
| Start from repo root (cwd-relative `uploads/`, `server/assets`, `scripts/parse_bank_statement.py`) | `invoices.ts` logo route, `bankStatementService.ts` |
| Python 3 with `pdfplumber` and `PyMuPDF` (**no requirements file**) | `scripts/parse_bank_statement.py` imports |
| Exactly **one** instance (single local SQLite file) | `docs/PRODUCTION_AUDIT.md` §5; architecture |
| TypeScript runtime `tsx` in production (devDependency!) — `npm install --omit=dev` would remove it **[R]** | `package.json` scripts/devDependencies |

## 3. API accessibility & HTTPS for mobile

- Mobile clients need a **stable public HTTPS hostname** reachable from the Internet/cellular. Whether the current API is publicly reachable or restricted (VPN, IP allow-list, basic auth) is **[U]**. README says to run the app "only where access is otherwise restricted" — suggesting restricted access in production **[I]**.
- iOS (ATS) and Android (cleartext blocked by default) require valid TLS; self-signed certs and plain HTTP will not work in release builds **[Rec]**.
- The app already emits HSTS in production (`app.ts`), so HTTPS is expected at the edge.
- If production is VPN/IP-restricted, mobile access needs a decision: expose the API publicly **after** authentication exists, or require VPN on devices (poor UX). This is decision **D-04** in [10](10_RISKS_GAPS_AND_DECISIONS.md).

## 4. Environment variables

| Variable | Needed by | Present in `.env.example` | Note |
|---|---|---|---|
| `NODE_ENV=production` | API | ✔ | |
| `PORT` | API | ✔ | default 5001 |
| `TRUST_PROXY` | API | ✔ (blank) | required behind a proxy so `req.ip`/rate-limits see real client IPs |
| `BACKUP_DIR`, `BACKUP_KEEP` | backup script | ✔ | |
| `PYTHON_PATH` | statement parser | ✘ | add to template |
| Future: token signing secret, token TTLs, `UPLOAD_DIR`, `DSA_DB_PATH`, CORS origins, Expo push credentials | new | — | needs env loading first |

**[R]** `dotenv` is installed but **never imported** — a `.env` file is not read unless the process manager injects variables. Any new secret therefore depends on fixing this or on the supervisor.

## 5. Reverse proxy considerations
Items to verify on the live proxy **[U]** (cannot be checked from the repo):
- `client_max_body_size` (nginx default **1 MB**) must be ≥ 15 MB for statement/compliance uploads (app allows 15 MB; commission files 10 MB).
- Proxy read/send timeouts must exceed the Python parser run time (no timeout in the spawn call, [V] none found in `bankStatementService.ts` lines 60–116).
- Forward `X-Forwarded-For/Proto` and set `TRUST_PROXY` to the correct hop count.
- Compression is done by Express (`compression()`); avoid double compression.
- Keep long-lived keep-alive for mobile clients; no sticky sessions needed (single instance).
- If a WAF/rate-limit exists, whitelist the mobile app's traffic pattern (token refresh bursts).

## 6. CORS requirements
- **Web (same origin):** the SPA is served by the same Express app; no CORS needed. [V] no CORS middleware exists.
- **Native mobile:** CORS does not apply to React Native networking.
- **Expo Web / any browser client on another origin:** would require an explicit allow-list (BC-15). Not recommended as a target.

## 7. Mobile connectivity, build and release requirements

| Topic | Requirement | Status |
|---|---|---|
| API environments | At least **staging** and production base URLs; mobile `preview` builds must hit staging | No staging environment is represented in the repo **[U]** |
| Test data | Seeded demo data only (`scripts/seed_demo.ts` refuses `NODE_ENV=production`); never copy production DB to staging without anonymisation | [V] seed guard |
| Build service | Expo **EAS Build** (cloud) or local builds; signing credentials in EAS secrets | New |
| Store accounts | Apple Developer Program, Google Play Console (or internal-only distribution via EAS internal/TestFlight) | Ownership **[U]** |
| App identifiers | bundle id / package name, icons, privacy labels (financial data) | New |
| Updates | EAS Update (OTA) for JS-only fixes; native changes need a store build | New |
| API compatibility | Backward-compatible API (additive); `min app version` endpoint (BC-18) to force upgrades | New |
| Privacy/legal | Privacy policy, data-safety form (financial/contact data), account deletion policy if distributed publicly | **[U]** |
| Distribution scope | Internal staff app → prefer internal distribution/MDM over public store | **[U]** decision |

## 8. File storage
- Local disk only: `uploads/temp` (statements; temp), `uploads/compliance`, `uploads/commission-invoices`; DB stores paths. No object storage, no antivirus scan, no encryption at rest [V].
- Mobile uploads (camera/PDF picker) land in the same folders; disk quotas and a retention/cleanup policy for `uploads/temp` are **[U]** (statement temp files are unlinked on success, failure and pending-cancel paths — verified in `bankStatementService.ts`; retention of `compliance`/`commission-invoices` is by design).
- Consider moving to object storage (DigitalOcean Spaces) **only if** disk growth or multi-instance becomes real — not a mobile prerequisite.

## 9. Database backup considerations
- `npm run backup` creates consistent snapshots (`db.backup`) with an `integrity_check` and retention; it prints a reminder that `uploads/` is **not** included [V].
- Scheduling (cron), off-server copies and restore tests are **[U]** (the audit doc lists them as open P1).
- Mobile raises the stakes: more write paths (credits, invoices) and retry duplicates; take a backup before enabling write-capable mobile features and rehearse a restore.
- Include `data/dsa.db`, `-wal`/`-shm` handling (use the script, not file copy), and `uploads/`.

## 10. CI/CD implications
- No pipeline exists. For safe backend changes (auth, pagination, idempotency) add CI that: installs, type-checks (`tsc`), runs `npm test` **against an isolated test DB** (needs BC-22; today tests seed `data/dsa.db`).
- Mobile repo: CI with typecheck, lint, Jest, EAS preview builds on PR, E2E smoke on a staging API.
- Deployment of backend changes should include a pre-deploy `npm run backup` and a rollback plan; auth rollout is a coordinated web+API release ([08](08_BACKEND_REUSABILITY_AND_REQUIRED_CHANGES.md) §7).

## 11. What can remain unchanged vs. what may need modification

| Remain unchanged | Probably needs modification / verification |
|---|---|
| Single-VM, single-process Node + SQLite topology | Public HTTPS hostname/cert for mobile; firewall/IP rules **[U]** |
| Express serving API + web build | Proxy body-size & timeout limits **[U]** |
| `npm run backup` mechanism | Scheduling + off-site copy + `uploads/` coverage **[U]** |
| Local disk uploads | cwd independence, configurable paths (BC-14) |
| `NODE_ENV`, `PORT`, `TRUST_PROXY` | env loading (`dotenv`), new secrets, `PYTHON_PATH` documented |
| Web SPA build/serve | Staging environment for mobile testing; CI; `tsx` availability in prod install |
| — | Monitoring/logging/alerting (none in repo) |

## 12. Not audited
Live server configuration, DNS, certificates, firewall, OS patching, actual backup jobs, resource sizing, process supervision — all deliberately out of scope (no live access).
