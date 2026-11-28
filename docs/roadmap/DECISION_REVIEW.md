# DSA-Mobile — Decision Review

> **HISTORICAL DOCUMENT (2026-11-26).** The authoritative decision register is [IMPLEMENTATION_ROADMAP.md §7](IMPLEMENTATION_ROADMAP.md). A9 and A16 are approved; Telecalling and repository identity are decided; **all other items below are Deferred with defaults and resolution phases and do not block development.** No further review loop is planned.
>
> **Decision 1 (A9) was APPROVED by the owner on 2026-11-26 as recommended (A9-1) and applied; decisions 2–8 below remain pending.** Specifics (token lifetimes, refresh rotation, session/device management) are for BT-2 planning.
>
> **Status: Decisions 2–8 are PROPOSALS — NOT APPROVED.** Every recommendation for them is mine and is waiting for the owner's answer; the roadmap, sequence, tracker and `CLAUDE.md` do not reflect any outcome for them. **Decisions 9 (Telecalling) and 10 (repository identity) were decided by the owner on 2026-11-26** and have been applied; see §8, §8a.
> **Date:** 2026-11-26 · **Scope:** A9, A16, A20, A22 (from `13_FINAL_ARCHITECTURE_DECISIONS.md`), BT-3 placement, Home/About module separation.
> **Method:** Options come only from the audit documents (03, 08, 09, 10, 13, 14, 15, 11, 16). Where I add a consideration that is not in the audit, it is labelled **[Review note]**. External platform behaviour (Apple, Google, Expo) is labelled **[Verify at P0]** because it is not in the repository and may have changed.

## 0. How the decisions interact

| Pair | Interaction |
|---|---|
| A9 ↔ A22 | Exposing the API publicly (A22) makes the quality of the auth model (A9) the *only* protection. A22 must not go live before A9's implementation (BT-2) is live. |
| A20 ↔ A22 | Internal distribution (A20) does **not** remove the need for a public HTTPS API: internal testers on cellular still reach the API from the Internet. Only a VPN requirement would, and the audit rates that poor UX. |
| A9 ↔ A16 | The audit's `sessions` table design includes a device label (03 §7). If A16 later adds push, a device registry can link to sessions without reworking auth. No need to build push to keep that option open. |
| A9/A22/A20 ↔ BT-1/BT-2 | BT-2 cannot be planned until A9 is decided (D-01). Staging (BT-1) needs the A22 *principle* for staging. |

---

# 1. A9 — Authentication model

### 1.1 Exact original question / text
Doc 13 §A, row A9:

> **Auth model** — *Opaque bearer tokens*: short-lived access token + refresh token, both stored hashed in a new `sessions` table; revocation on logout/deactivate; password hashing via Node `crypto.scrypt`; login rate-limit. **Reason:** Lost-phone revocation matters; DB is already authoritative; no new dependency. **Alternatives considered:** Stateless JWT (no revocation without deny-list); cookies (poor fit). **Status: Requires my approval.**

Doc 13 §C: "D-01 — Auth model A9 — Opaque access+refresh tokens." Doc 10 §3 D-01 states the options as "opaque sessions (revocable) vs signed JWT + refresh".

### 1.2 Available options (all from the audit)
| | Option | Source |
|---|---|---|
| **A9-1** | Opaque bearer tokens: short access + refresh token, stored hashed in a `sessions` table; server-side revocation | 13 A9, 03 §7.2, 10 D-01 |
| **A9-2** | Stateless signed JWT (+ refresh) | 13 alternatives, 03 §7.2, 10 D-01 |
| **A9-3** | Cookie/session authentication | 13 alternatives ("poor fit"); 03 §6 "not recommended" |

Bundled sub-choices inside A9: password hashing `crypto.scrypt` (13, 03 §7.3) versus `argon2` (03 §7.3 offers it as an alternative; it is a new dependency); login rate limit (both); credential provisioning (BC-A2, required under every option).

### 1.3 Facts established from the repository
- Authentication does not exist today. `authMiddleware.ts` impersonates the first Superadmin; `requireSuperadmin` is a no-op; the `users` table has no credential column (03 §1).
- `server/db.ts` **drops** a legacy `users.password_hash` column on boot (03 §1). Under any option BT-2 must remove or replace this, or credentials would be deleted at each restart. **[Review note]** This must appear in the BT-2 plan.
- `dotenv` is declared but never loaded (R-12, 09 §4). Any option needing a signing secret depends on fixing this (BC-A3/BT-1). Opaque tokens, being random strings stored hashed, need **no signing key**, so they depend less on this.
- The stale `PRODUCTION_AUDIT.md` describes an earlier design with scrypt and HMAC-signed 12-hour tokens. It is not in the code. Whether git history holds that implementation is **not inspected** (03 §1). It may be a starting point but is not assumed.
- The web app must change in the same release under every option: login screen, `Authorization` header (`src/api/client.ts`, `AuthContext.tsx`) (08 §7.3, D-10).
- SQLite is single-instance (09 §2). A session lookup per request is one indexed read; it fits the existing synchronous `better-sqlite3` model.

### 1.4 Comparison

| Aspect | A9-1 Opaque + sessions table | A9-2 Signed JWT + refresh | A9-3 Cookies |
|---|---|---|---|
| **Technical** | New `sessions` table; one DB lookup per request; token rotation on refresh | No per-request DB read for access tokens; refresh tokens still need storage to be revocable | Browser-style cookie jar semantics; RN has none by default; the web app uses none today |
| **Security** | Immediate revocation (logout, deactivation, lost phone); tokens hashed at rest; nothing to forge | Access token valid until expiry unless a deny-list is added (which needs the DB anyway); needs a protected signing secret | Not suited to native; CSRF considerations arrive that do not exist today |
| **Existing backend** | `authMiddleware` replaced by session lookup; `/auth/me` returns the token's user; new tables/routes (BC-A1/A2); `password_hash` drop removed | Same routes; adds secret management and a deny-list/refresh store | Would add cookie middleware and CORS/CSRF concerns |
| **Mobile** | Bearer header; refresh-once interceptor; SecureStore | Same client behaviour. Client may read expiry from the token; not needed | Poor fit; extra native handling |
| **Pros** | Revocation fits "lost phone" (the stated reason); DB is already authoritative; no new dependency; no signing secret | Fewer DB reads; common pattern | None identified for this project |
| **Cons** | One DB read per request (negligible at this scale, load unknown [U]); the revoked-session table grows and needs cleanup | Revocation weakness; secret rotation risk; still needs a store for refresh | Doesn't fit native; audit rejects it |

Sub-choice (scrypt vs argon2): scrypt is built into Node (no dependency; the earlier design used it per the stale doc). argon2 is a stronger default in general practice but adds a native dependency to a server with a single-VM deployment and unpinned dependencies already flagged (R-14). **[Review note]**

### 1.5 Recommendation
**A9-1 — opaque access + refresh tokens in a `sessions` table, `crypto.scrypt`, login rate limit.** This is the same as the audit's recommendation.

### 1.6 Why, for DSA specifically
1. The app holds financial and tax data and runs on staff phones; a lost phone must lose access immediately. Only the opaque model gives that without extra machinery.
2. The database is already the single source of truth, in one process on one VM; the extra read is the cheapest possible form of state.
3. The server has no working env loading today; opaque tokens avoid creating a hard dependency on a signing secret for the first auth release.
4. No new dependency, in a repo with no CI and unpinned Python deps.

### 1.7 Decide now or defer?
**Decide before BT-2 planning (Gate A).** It cannot be deferred past that point. Deciding in P0 is recommended because BT-2 is the long pole: BT-2 gates S1, S2 and every module.

---

# 2. A16 — Notifications

### 2.1 Exact original question / text
Doc 13 §A, row A16:

> **Notifications** — **Deferred** (not MVP, not Phase 2 planning until events are chosen). Eventual: `expo-notifications` + new device registry. **Reason:** No backend infrastructure; needs event definitions. **Alternatives considered:** In-app polling only. **Status: Requires my approval (confirm deferral).**

Doc 13 §C: "A16 — Notifications deferred — Yes."

### 2.2 Available options (from the audit)
| | Option | Source |
|---|---|---|
| **A16-1** | **Defer** push entirely: not in MVP, and not planned until events are chosen | 13 A16, 14 §4 |
| **A16-2** | Plan push as an eventual feature using `expo-notifications` + a new device registry (BC-12), after the owner picks events | 13 (eventual), 08 BC-12, 07 §10, 11 Phase 10 ("if approved") |
| **A16-3** | In-app polling only (no push) | 13 alternatives |

A16-1 and A16-2 are not mutually exclusive in time: A16-1 is "defer now"; A16-2 is "what later". The decision asked is whether to confirm deferral.

### 2.3 Facts from the repository
- No device registry, notification sender, or event hooks exist (R-23, 08 BC-12, 07 §10).
- Push requires auth first (devices belong to users/sessions): BC-12 depends on BC-01 in the backend dependency graph (08 §6).
- The audit never defined which events matter (07 §10: "confirm which events matter").
- No MVP feature (M1–M10) depends on notifications (14 §1).

### 2.4 Comparison

| Aspect | A16-1 Defer | A16-2 Schedule push as a later feature | A16-3 In-app polling only |
|---|---|---|---|
| **Technical** | Nothing to build | Device endpoint, token storage, sender, event hooks on the server; `expo-notifications`, push credentials, deep-link handling on mobile | Periodic refetch (TanStack Query already provides this); no server work |
| **Security** | No new surface | New third-party path (Expo Push Service → platform push). **[Review note]** Payloads should carry no financial data, only a deep link; device tokens are new personal-ish data | No new surface; data only travels over the authenticated API |
| **Existing backend** | None | New table/routes/sender; touches write paths to emit events (BC-12; depends on BC-16 audit hooks) | None |
| **Mobile** | None | Platform credentials in Apple/Google/EAS accounts; permission prompts; handling of tapped notifications | Cheap; battery/data cost; only while app is open |
| **Pros** | Keeps MVP read-only and small; avoids guessing events | Timely alerts for approvals/payments once events are known | No infrastructure |
| **Cons** | Users must open the app to see changes | Large unknown scope until events are chosen | Not true notification; no background alerts |

### 2.5 Recommendation
**A16-1: confirm deferral.** Treat A16-2 as post-MVP candidate X-10 (already in the roadmap), to be scoped only after the owner names the events. A16-3 needs no decision.

### 2.6 Why, for DSA
The MVP is read-only, so there is nothing urgent to notify about: approvals, receipts and tranches are all Phase-2 features. Events do not exist and have not been chosen. Building the device registry now would be speculative backend work on a codebase whose critical gap is authentication. The only forward-looking hook worth keeping is the device label in `sessions`, which costs nothing.

### 2.7 Decide now or defer?
**Confirm now (cheap, stabilises scope); the substantive push decision can wait** until after the R1 pilot. Nothing in P0–R1 is affected by either answer if deferral is confirmed. If you want push earlier, the roadmap needs a new unit and BC-12 added to the backend track.

---

# 3. A20 — Internal distribution

### 3.1 Exact original question / text
Doc 13 §A, row A20:

> **Build/release** — EAS Build profiles `development` / `preview` (staging API, internal) / `production`; EAS Update for JS-only fixes; **internal distribution first** (TestFlight/Play internal). **Reason:** Internal staff app handling financial data. **Alternatives considered:** Public store launch. **Status: Requires my approval (distribution).**

Doc 13 §C: "D-08/A20 — Internal distribution first — Yes." Doc 10 D-08: "Distribution (internal/MDM/TestFlight vs public store) — internal first."

### 3.2 Available options (from the audit)
| | Option | Source |
|---|---|---|
| **A20-1** | Internal distribution only: TestFlight / Play internal (EAS internal) | 13 A20, 09 §7 |
| **A20-2** | MDM-managed distribution | 09 §7 ("internal distribution/MDM"), 10 D-08 |
| **A20-3** | Public store launch | 13 alternatives, 09 §7, R-30 |

The text says "internal distribution first": it does not say whether public launch is ever planned. **[Review note]** The approval should state whether "first" means "only for now, public store revisited later" or "never public".

### 3.3 Facts from the repository
- The app is an internal staff app (13). Whether it is distributed through a public store is flagged **[U]** (09 §7).
- Public distribution needs a privacy policy, a data-safety form for financial/contact data, and an account-deletion policy (09 §7); store review delays are a risk (R-30).
- Apple Developer, Google Play and Expo accounts are all required for **any** of these options (16 §3). Ownership is unknown.
- EAS Update (OTA) works for JS-only fixes in all options; native changes need a new build (09 §7).
- A minimum-supported-version endpoint (BC-18) is "recommended before store release, cheap" (13 §B5, 15 Phase 8).

### 3.4 Comparison

| Aspect | A20-1 TestFlight / Play internal | A20-2 MDM | A20-3 Public store |
|---|---|---|---|
| **Technical** | EAS `preview`/`production` profiles; testers enrolled by account | Needs an MDM product the audit does not identify **[U]** | Store listing, review, assets, screenshots |
| **Security** | Controlled tester list; app not discoverable | Strongest device control, if MDM exists | App discoverable by anyone; its API URL is in the bundle (A21), so the API's own security carries everything |
| **Backend** | None | None | BC-18 min-version becomes important; account deletion expectations |
| **Mobile** | Identifiers, signing, EAS config (same for all) | Same + MDM packaging | Privacy labels, review compliance, release timing |
| **Pros** | Fast; no store review for internal tracks **[Verify at P0]**; fits staff-only app | Managed devices and policies | Easiest install for users |
| **Cons** | Tester count limits and build-expiry rules exist **[Verify at P0]**; each tester needs an Apple ID/Google account | Unknown availability and cost | Review delays; exposes a financial-data app publicly; legal/privacy work (R-30) |

### 3.5 Recommendation
**A20-1: internal distribution via TestFlight / Play internal, for MVP.** Record explicitly that public store launch and MDM are **not decided** and would need a new owner decision and a roadmap change. Same as the audit's recommendation.

### 3.6 Why, for DSA
It is a staff tool handling client contact data, bank details and invoices; there is no business need for public discoverability. Internal tracks avoid the privacy/data-safety workload (R-30) for the first release. The tester count is modest for an internal team **[confirm numbers at P0]**.

### 3.7 Decide now or defer?
**Confirm now; defer the public-store question.** Reasons: P0 must establish which accounts exist (16 §3), and F1 must build the three EAS profiles. The distribution mode itself matters only at R1.

---

# 4. A22 — Network exposure

### 4.1 Exact original question / text
Doc 13 §A, row A22:

> **Network exposure** — Public **HTTPS** hostname **only after** auth is live; staging first. **Reason:** Cellular access; ATS/cleartext rules. **Alternatives considered:** VPN-only (poor UX). **Status: Requires my approval.**

Doc 13 §C: "D-04/A22 — Public HTTPS after auth — Yes, staging first." Doc 10 D-04: "Network exposure — public HTTPS + auth vs VPN/IP allow-list."

### 4.2 Available options (from the audit)
| | Option | Source |
|---|---|---|
| **A22-1** | Public HTTPS hostname, **only after** auth is live; staging first | 13 A22, 10 D-04 |
| **A22-2** | VPN-only access for devices | 13 alternatives, 09 §3 |
| **A22-3** | IP allow-list (restricted access) | 10 D-04 (option text), 09 §3 (lists "VPN, IP allow-list, basic auth" as possible current restrictions) |

### 4.3 Facts from the repository
- Current production exposure is **unknown [U]**. The README says to run the app "only where access is otherwise restricted" (03 §1), which suggests restriction today **[I]** (09 §3).
- iOS App Transport Security and Android's cleartext block require valid TLS in release builds; self-signed certificates and plain HTTP will not work (09 §3). HSTS is already emitted in production, implying HTTPS at the edge (09 §3).
- **[Review note]** One Express process serves both the API and the web SPA (`dist/`) (09 §1). A public hostname on that process makes the web app's pages reachable too, unless the proxy separates paths. This is a topology question for the owner's read-only verification.
- Proxy limits that matter and are unverified: body size ≥ 15 MB for uploads (MVP has none), timeouts, `TRUST_PROXY` for correct client IPs in the login rate limit (09 §5).
- The API has no rate limiting today, synchronous SQLite, and unbounded list endpoints (R-07, 03 §3) — a public endpoint is exposed to abuse until BT-2/BT-3 land.
- No staging environment exists (R-24).

### 4.4 Comparison

| Aspect | A22-1 Public HTTPS after auth | A22-2 VPN-only | A22-3 IP allow-list |
|---|---|---|---|
| **Technical** | Public DNS name + TLS certificate; proxy config verified; staging on its own host | Each phone needs VPN client and connection; infra must host VPN | Phones on cellular have changing IPs, so an allow-list fits fixed office networks, not mobile staff **[Review note]** |
| **Security** | Relies on auth (A9) and rate limiting; larger attack surface; R-01 must be closed first | Smallest attack surface; adds VPN-credential management | Small surface; breaks on cellular |
| **Existing backend** | Login rate limit (already in BT-2); `TRUST_PROXY` set; no code beyond BT-2 | None | None |
| **Mobile** | Simple: HTTPS URL per EAS profile | App unusable without VPN; poor UX (13) | App unusable off-allow-list |
| **Pros** | Works anywhere; standard; matches ATS rules | Strongest network control | Simple for fixed locations |
| **Cons** | Internet-facing financial API | UX burden; support load; MDM/VPN tooling unknown **[U]** | Does not suit field/cellular use (13's stated reason: "Cellular access") |

### 4.5 Recommendation
**A22-1, with explicit conditions:**
1. **Staging** is public HTTPS from the start, **demo data only** (nothing sensitive to expose).
2. **Production** is exposed to mobile only when: BT-2 is live in production; a verified backup and rehearsed rollback exist; the owner has verified proxy limits, TLS, firewall and timezone (16 §3); login rate limiting is verified through the proxy.
3. The owner decides whether the web SPA remains reachable on the same public hostname.

### 4.6 Why, for DSA
The stated purpose is a mobile app used on cellular; VPN-only or IP-restricted access defeats that. The residual risk is real (an open Internet-facing financial API), but it is the same risk the audit already treats as Critical (R-01), and the control is auth, which BT-2 delivers before any exposure. Conditioning production exposure on BT-2 live avoids creating a state where the API is both public and unauthenticated.

### 4.7 Decide now or defer?
**Decide the principle now** (it shapes BT-1's staging design and BT-2's rate-limit requirements). The **production go-live timing is deferred** to R1, which already requires the conditions above.

---

# 5. BT-3 placement review

### 5.1 What BT-3 is
`BT-3` = BC-A5: optional `page`, `limit`, `search` on `GET /api/invoices`; absent parameters keep today's behaviour (13 §B2, 15 Backend track).

### 5.2 Evidence — what actually needs BT-3

| Question | Evidence | Finding |
|---|---|---|
| Is the **Files** list paginated already? | 02 line 58: `GET /api/files` has `page`, `limit ≤ 100`, filters, and returns `pagination{…totalAllFiles, activeFilesCount}`. 08 §2 lists it as "Reuse As-Is". 14 M3/M4: "Backend change needed? **No**" | **Files does not need BT-3** |
| Does **Home** need it? | 14 M2: uses `GET /api/files?limit=1`; "Backend change needed? No" | **No** |
| Is the **Invoices** list unbounded? | 02 line 86: `GET /api/invoices` → `{invoices:[SELECT *]}` "unbounded". 14 M6: "**Yes — BC-A5**". 13 BC-A5: "MVP invoice list must not download the table" | **Yes — Invoices list needs BT-3** |
| Do PDF and receipts need it? | They are by-invoice-id endpoints (`/:id/pdf`, `/:id/remarks`). 14 M8/M9: "No" backend change except auth | No — but both are reached only from the invoice list, so they follow MOD-03 anyway |
| Does master-data need it? | Small, stable pick-lists (08 §2) | No |
| What did the original roadmap say? | 15 Phase 5 (Files + Home) prerequisites: "Phase 4" only. 15 Phase 6 (Invoices): "Phase 4; **BT-3 on staging**" | The **text** gates Invoices only |
| Why does the diagram disagree? | 15 diagram: `BT -- "BT-3 (BC-A5)" --> P5`. In the older doc 11, the edge was `B1 -. "BC-03" .-> P6["P6 Clients/Files"]`, because old Phase 6 *was* Files. When 15 renumbered (Files became Phase 5, Invoices Phase 6) the edge was carried to Phase 5, while the Phase 6 text was updated | The diagram edge is a **leftover from renumbering**. Text and doc 14 agree with each other |

### 5.3 Verdict: BT-3 gates **Invoices only** (MOD-03)
**Hard gate: MOD-03 only.** Not Files, not Home, not both, not any other module.

### 5.4 Placement findings that go beyond "which module"

1. **S2 has a soft dependency on BT-3.** S2's scope includes Zod schemas, recorded fixtures and contract tests for **every MVP endpoint**, including the invoice list. Before BT-3, the list is the unpaged `{invoices:[…]}`; after BT-3, paged requests return a page plus total (the exact envelope is not specified in the audit). Recording the invoice-list fixture and schema before BT-3 means doing it twice, or leaving the "schema drift fails CI" criterion untrue for that endpoint. **[Review note]**
2. **BT-3 after BT-2 is better than before it.** BT-3 only requires BT-1. But BT-2 changes the authentication middleware in the same codebase; writing BT-3's tests after BT-2 means they are written once against the authenticated API.
3. **Scope gap in BC-A5.** Doc 14 M6 says the invoice list supports "search by number/client, **filter by firm/month**". Doc 13 BC-A5 specifies only `page`/`limit`/`search`. Doc 08's broader BC-03 included "status, date filters". Without firm/month parameters, MOD-03 cannot filter correctly on paged data (client-side filtering of a single page would give wrong results). **Decision needed:** extend BC-A5 to include `firm_id` and a month/date filter, or reduce the MVP invoice filters to search only. **[Review note]**
4. **Test dataset.** 15 Phase 6 requires "a 1000-invoice staging dataset". The audit confirms a seed script exists (`seed_demo.ts`) but not that it produces 1000 invoices **[U]**. BT-1/BT-3 must provide it.

### 5.5 Placement options

| Option | Position | Assessment |
|---|---|---|
| **P-A** *(recommended)* | Immediately after BT-2, before S1 (BT-1 → F1 → F2 → BT-2 → **BT-3** → S1 → S2 → MOD-01…) | Backend work stays contiguous in the DSA-Web session; BT-3 tested once against real auth; S2 can record the true paged invoice contract. Cost: S1 starts one unit later; no module is blocked unnecessarily. |
| P-B | Keep current: after S2, before MOD-01 | Valid dependency-wise for MOD-03. S2 must then exclude the invoice list from its fixtures and contract tests, and MOD-03 adds them. Breaks "S2 covers every MVP endpoint". |
| P-C | Immediately before MOD-03 (after MOD-02) | Latest possible; same S2 limitation as P-B; a backend context switch in the middle of feature work. |

### 5.6 Recommendation
Hard-gate **MOD-03 only**, schedule it **P-A (right after BT-2)**, and resolve the filter-scope gap before BT-3's Gate A. Correct the dependency wording in the roadmap/sequence accordingly after approval.

### 5.7 Decide now or defer?
Placement can be decided any time before BT-2 closes; I recommend deciding now since it changes the sequence. The filter scope must be decided before BT-3 Gate A.

---

# 6. Home (MOD-02) and About (MOD-06) separation review

### 6.1 What each contains today (sequence doc)
| | Scope | Prerequisites | Data source |
|---|---|---|---|
| MOD-02 Home | Active/total file counts from `GET /api/files?limit=1`, shortcuts to Files and Invoices, pull-to-refresh | MOD-01 | Server API |
| MOD-06 About | App version, API environment, user/role, sign out | S1 | Build config + `/auth/me` (no new API) |

### 6.2 Findings

1. **They are unrelated in dependencies and data.** Home needs Files data; About needs build config and the session. They share nothing.
2. **S1 has an unverifiable criterion without a sign-out control.** S1's baseline acceptance includes "logout leaves no tokens or cached responses". Doing that on a device needs a visible sign-out control. In the current sequence the only sign-out UI belongs to MOD-06, which comes **after** S1 is Approved. So either S1 is approved without its logout path ever verified in the app, or S1 must quietly build part of MOD-06. **[Review note]** This is a sequencing defect in my documents.
3. **About is tiny.** A static info screen plus one button wired to S1's logout. Running it as a standalone module costs two approval gates and the full document set (analysis, requirements, plan, criteria, test, verification, completion, regression) for very little content.
4. **About is tightly coupled to S1**: it shows the user and role from `/auth/me`, the environment from F1 config, and calls S1 logout. Its security-relevant behaviour (what is shown, what is wiped) is exactly what the S1 security review covers.
5. **Home is a real feature** with parity checks against the web, its own loading/empty/error states, and its own regression surface.

### 6.3 Options

| Option | Description | Scope | Dependencies | Testing | Maintainability |
|---|---|---|---|---|---|
| **H-A** | Keep separate; add a minimal sign-out control to S1 | MOD-06 later replaces/extends it | Clean | Logout tested in S1; About tested again later | Two places to maintain sign-out UI; some rework |
| **H-B** *(recommended)* | **Fold About into S1** ("Authentication & session UI": login, sign-out, About/profile). Keep Home as MOD-02 | S1 grows by one static screen; MVP modules drop to MOD-01…MOD-05 | Same prerequisites as S1 plus F1 config (already satisfied) | S1 verifies logout end-to-end in the real UI; About tests are small component tests | One owner for session-related UI; fewer gates |
| **H-C** | Merge Home and About into one module | Two unrelated things | Home needs Files; About does not, so the merged module's prerequisites become the larger set | Mixed parity checks and session checks in one report | Poor cohesion |
| **H-D** | Keep both separate unchanged | As now | S1 cannot verify logout in-app | Gap in S1 verification | — |

### 6.4 Recommendation
**H-B.** Fold About into S1 and keep Home as its own module. This resolves the S1 sign-out gap, removes a low-value gate, and respects the "one capability per module" rule for Home. The cost is that S1's Gate B includes one small additional screen, which sits naturally under the security review it already needs.

Impact on documents if approved: sequence (S1 scope, remove MOD-06, renumber), roadmap table and MVP-feature mapping (M10 → S1), status tracker, and the testing-doc unit table. No code is affected.

### 6.5 Decide now or defer?
**Decide now.** It changes the sequence before any unit starts. It becomes much more expensive once S1 has begun.

---

# 7. Additional findings from this review (for your awareness)

| # | Finding | Where it matters |
|---|---|---|
| F-1 | `server/db.ts` drops `users.password_hash` on every boot. BT-2 must handle this. | A9 / BT-2 plan |
| F-2 | S1 cannot verify sign-out in the app under the current sequence (see §6.2). | Home/About decision |
| F-3 | BC-A5 as written lacks the firm/month filters that MVP M6 requires. | BT-3 scope |
| F-4 | The 1000-invoice staging dataset is required by the acceptance criteria, but the seed script's capability is unknown. | BT-1/BT-3 |
| F-5 | The 15 diagram's BT-3 → Phase 5 edge is a renumbering leftover; text and doc 14 agree it gates invoices only. | BT-3 |
| F-6 | One process serves API and web SPA; a public hostname exposes both unless the proxy separates them. | A22 |
| F-7 | A20's "first" is ambiguous: internal-only for now, or never public. | A20 |

---

# 8. Decisions requiring your approval

Nothing below is approved. Please answer each row; "Defer" is a valid answer where marked.

| # | Decision | Recommended | Alternatives | Can defer? | Your answer |
|---|---|---|---|---|---|
| 1 | **A9** Authentication model | A9-1 opaque tokens + `sessions` table + scrypt + rate limit | A9-2 JWT; A9-3 cookies | — | ☑ **APPROVED A9-1 by owner, 2026-11-26.** Lifetimes, rotation, device management finalised in BT-2 planning |
| 2 | **A16** Notifications | A16-1 confirm deferral; push = post-MVP X-10 | A16-2 schedule push; A16-3 polling only | Substantive push decision, yes | ☐ Approve rec ☐ Alternative: ___ |
| 3 | **A20** Distribution | A20-1 internal TestFlight/Play internal; public store and MDM left undecided | A20-2 MDM; A20-3 public store | Public-store question, yes | ☐ Approve rec ☐ Alternative: ___ |
| 4 | **A22** Network exposure | A22-1 public HTTPS after auth; staging public now with demo data; production only under the §4.5 conditions | A22-2 VPN; A22-3 IP allow-list | Production timing, yes (to R1) | ☐ Approve rec ☐ Alternative: ___ |
| 5 | **BT-3 gates** | MOD-03 (Invoices) only | Files only / both | No | ☐ Approve rec ☐ Alternative: ___ |
| 6 | **BT-3 placement** | P-A: right after BT-2 | P-B (keep); P-C (before MOD-03) | Before BT-2 closes | ☐ Approve rec ☐ Alternative: ___ |
| 7 | **BC-A5 invoice filters** | Extend BT-3 to include firm and month filters | Search only; reduce MVP filters | Before BT-3 Gate A | ☐ Extend ☐ Search only ☐ Defer |
| 8 | **Home / About** | H-B: fold About into S1; Home stays MOD-02 | H-A, H-C, H-D | No | ☐ Approve rec ☐ Alternative: ___ |
| 9 | **Telecalling** | **DECIDED BY OWNER, 2026-11-26:** not deferred; it is the first feature module (MOD-TC), analysed only after the foundation is Approved. *Applied to the docs.* Open follow-up questions are in §8a (Q-T1) | — | — | Decided (follow-ups in §8a) |
| 10 | **Repository identity** | **DECIDED BY OWNER, 2026-11-26:** this repository is DSA-Mobile, the separate mobile app repository (the audit's `dsa-mobile`). *Applied to the docs.* Host, branch policy and CI provider are still P0 items | — | — | Decided |

## 8a. Telecalling — owner decision and follow-up questions

**Decision (owner, 2026-11-26):** Telecalling is the first feature module, developed after the mobile foundation is completed and approved. Workflow: foundation complete → approved → analyse Telecalling → requirements, plan, API mapping, acceptance criteria → implement → test, verify, fix → documentation and approval → only then the next module. This matches the lifecycle already in `MODULE_DEVELOPMENT_PROCESS.md`; nothing in that process changed.

**What the audit says about Telecalling (so the analysis starts from facts):**
- Web screen `Telecalling.tsx` (about 1,247 lines): client-only Excel/CSV lead import and a call-queue UI; the contacts queue is initialised with **dummy records**; there is **no API and no database table** (docs 05, 06 #30, 12 C11).
- The only backend mention is BC-20, "Telecalling backend — only if product confirms; none exists" (doc 08).
- The audit marked it "Unknown — likely the best fit for a phone (calls)" (doc 06) and later Deferred (docs 12–14).
- Lead import uses the `xlsx` library, which has an advisory reported by the earlier audit and not re-verified (R-22).

**Consequences I have applied or flagged (none of them invented requirements):**
1. A new unit **MOD-TC** exists in the roadmap, sequence and tracker, with no scope beyond "to be fixed in analysis and Gate A".
2. **API mapping may be empty.** Step 4 of your workflow asks for API mapping, but no Telecalling API exists. The analysis must establish what data exists and where, and whether a backend change in DSA-Web is needed (its own approved BT unit) or another approach. I have not assumed an answer.
3. Telecalling is **outside the audit's MVP definition (M1–M10)**, which was built on existing endpoints only.

**Questions for you (Q-T1) — these decide where MOD-TC sits, and I have not guessed:**

| # | Question | Options | My recommendation |
|---|---|---|---|
| Q-T1a | What does "mobile project foundation" include? | (i) F1 + F2 only (project, design system, navigation); (ii) F1 + F2 + S1 + S2 (also auth and API layer, plus the BT units they need) | (i) is the literal reading of your workflow, so analysis can start right after F2 is Approved. The analysis will say what MOD-TC needs. If it needs auth or the API layer, those units (and BT-n) become its prerequisites and MOD-TC is **Blocked** at that point rather than working around them. Choose (ii) if you want that infrastructure built before Telecalling analysis starts. |
| Q-T1b | Does Telecalling fall under the "read-only MVP" principle (no writes until idempotency/concurrency exist)? | (i) No: Telecalling's data handling is decided in its own analysis; (ii) Yes: read-only until the backend gates exist | (i). Logging call outcomes would be a write, so (ii) would likely empty the module. The risk of writes without idempotency is documented in R-08/R-16; the analysis should state how it is handled. |
| Q-T1c | Is the web Telecalling screen the functional reference, given it only holds dummy data? | (i) Yes, as a starting point only; (ii) No: you will supply the requirements | Your call. Either way I will not invent requirements. |

**Current placement:** provisional — immediately before MOD-01, i.e. after S2/BT-3 in the order. It changes with your answer to Q-T1a. It also depends on decisions 5–8 below (BT-3 placement, Home/About), so I have not renumbered any other module.

# 9. What I will change after you answer

Only the decisions you approve will be applied, consistently across the documents, and then I will stop. Planned edits by decision:

| Decision | Documents updated |
|---|---|
| 1 A9 | Roadmap §7 (mark resolved with date and your wording), `CLAUDE.md` §7 (remove "pending D-01"), BT-2 prerequisite note in the sequence, status tracker blockers |
| 2 A16 | Roadmap §7, status tracker; no sequence change if deferral confirmed |
| 3 A20 | Roadmap §7 and §8, `CLAUDE.md` §7, F1/R1 notes in the sequence, status tracker |
| 4 A22 | Roadmap §7 and §8, BT-1 and R1 prerequisites in the sequence, status tracker |
| 5, 6, 7 | Roadmap §3 table, dependency diagram and the BT-3 note; sequence order, BT-3 prerequisites, S2 and MOD-03 scope; status tracker order |
| 8 | Sequence (S1 scope, remove MOD-06), roadmap MVP mapping and counts, testing-doc unit table, status tracker |
| 9, 10 | Status tracker blockers, `CLAUDE.md` §1 if the repository answer changes |

The audit reference documents will not be modified. Until you answer, this file is the only change and the tracker is updated only to note that the review is pending.
