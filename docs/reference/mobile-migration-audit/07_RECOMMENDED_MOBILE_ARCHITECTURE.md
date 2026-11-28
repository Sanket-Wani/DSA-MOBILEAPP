# 07 — Recommended Mobile Architecture (proposal)

> Part of the [mobile migration audit](00_EXECUTIVE_SUMMARY.md). **Everything here is a recommendation. Nothing has been created.** Facts about the existing system are cited from [01](01_EXISTING_ARCHITECTURE_AUDIT.md)–[05](05_FRONTEND_AND_DESIGN_SYSTEM_AUDIT.md). Library versions are intentionally not pinned here: choose the current Expo SDK at project start **[U]** and pin then.

## 1. Guiding constraints derived from the audit

| Constraint (evidence) | Architectural consequence |
|---|---|
| Backend has no auth today ([03](03_AUTHENTICATION_SECURITY_AUDIT.md)) | App is built **against a future token API**; auth module is a thin, replaceable layer |
| Business rules live on the server; some leaked to web client ([04](04_DATABASE_SCHEMA_AND_BUSINESS_LOGIC.md) §5) | Mobile is a **thin client**: render server-computed values; no tax/receivable/commission math |
| Inconsistent response envelopes (`{files}`, `{invoice}`, `{success}`) ([02](02_BACKEND_API_INVENTORY.md)) | A per-endpoint **API layer with Zod parsing** normalises shapes in one place |
| Unbounded lists, non-idempotent POSTs | Paginated infinite queries; mutations disabled while offline; idempotency key sent when backend supports it |
| Sensitive financial data, PDFs | SecureStore for tokens, no sensitive data in logs, file cache cleared on logout |
| Web is desktop-dense, keyboard-first | Do **not** port screens 1:1; redesign as list → detail → sheet flows |

## 2. Proposed stack and why

| Choice | Purpose here | Alternatives (only where needed) |
|---|---|---|
| React Native + **Expo** (managed + EAS Build, **development builds** from the start) | Faster setup, OTA updates, consistent native modules | Bare RN only if a needed native module is unsupported |
| **TypeScript** (strict) | Shares types with backend contracts | — |
| **Expo Router** | File-based navigation, deep links (the web has none — mobile links to files/invoices become possible) | React Navigation directly (Expo Router is built on it) |
| **TanStack Query** | Server-state cache, pagination (`useInfiniteQuery`), retries, background refetch, offline persistence | SWR; Query is preferred for mutations + persistence |
| **Axios** | Interceptors for auth header, 401 refresh, error normalisation, upload progress, timeouts | plain `fetch` wrapper (acceptable; no upload progress on RN `fetch`) |
| **Zustand** (small) — *justified only for* session/auth state, selected firm, UI prefs | Tiny, non-React-tree state needed by Axios interceptors | React Context (fine if interceptors read from a module singleton) — **omit Zustand if the team prefers Context** |
| **React Hook Form + Zod** | Forms (create file, create invoice, credits) with schema validation; Zod also validates API responses | Formik (heavier) |
| **expo-secure-store** | Access/refresh tokens | — (never AsyncStorage for tokens) |
| `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-image-picker`, `expo-print`(optional) | Download/share PDFs, pick PDFs/photos for uploads | — |
| `@react-native-async-storage/async-storage` or MMKV | Query-cache persistence (non-sensitive) | MMKV is faster (dev build required) |
| `@react-native-community/netinfo` | Online/offline awareness | — |
| `expo-notifications` | Push (needs backend, BC-12) | — |
| `lucide-react-native` | Same icon language as web (`lucide-react`) | — |
| Jest + `jest-expo` + React Native Testing Library; MSW; Maestro | Unit/component/contract/E2E | Detox |

## 3. Repository & folder structure

Separate repository (e.g. `dsa-mobile`) — per the brief. Suggested layout:

```
dsa-mobile/
├─ app/                         # Expo Router (routes only; thin)
│  ├─ _layout.tsx               # providers: QueryClient, theme, auth gate
│  ├─ (auth)/login.tsx
│  ├─ (app)/
│  │  ├─ _layout.tsx            # tab bar: Home · Files · Invoices · Accounts · More
│  │  ├─ index.tsx              # dashboard
│  │  ├─ files/index.tsx, files/[id].tsx, files/new.tsx
│  │  ├─ invoices/index.tsx, invoices/[id].tsx, invoices/new.tsx   # new = Phase 2
│  │  ├─ accounts/index.tsx, accounts/[invoiceId].tsx
│  │  ├─ reports/ (gst, tds, pnl)                                  # Phase 2
│  │  ├─ banking/ , compliance/                                    # Phase 2
│  │  └─ more/ (profile, about, sign out)
├─ src/
│  ├─ api/                      # client.ts (axios), errors.ts, endpoints/*.ts, schemas/*.ts (Zod)
│  ├─ features/<feature>/       # hooks (queries/mutations), components, mappers, screens' view logic
│  ├─ design/                   # tokens.ts (from tokens.css), Text, Button, Card, Badge, Sheet, List, EmptyState…
│  ├─ auth/                     # session store, secure storage, refresh logic
│  ├─ lib/                      # format (₹, dates), files (download/share), env, logger
│  └─ types/                    # DTOs mirroring src/types/index.ts of the web repo
├─ assets/, app.config.ts, eas.json, babel.config.js, tsconfig.json
└─ __tests__/, e2e/
```

Sharing types with the web repo: start by **copying** DTO types from `src/types/index.ts` and guarding them with Zod at runtime. A shared npm package or generated OpenAPI is a later option once the API is stabilised (the server already imports one file from `src/` — `server/routes/compliance.ts` → `src/utils/complianceConfig.ts` — evidence that shared utils are workable).

## 4. API communication architecture

```mermaid
flowchart LR
  UI["Screen"] --> H["feature hook (useFiles, useInvoice…)"]
  H --> Q["TanStack Query (cache, retry, pagination)"]
  Q --> E["endpoints/files.ts"]
  E --> Z["Zod parse + shape normaliser"]
  E --> A["Axios instance<br/>baseURL = EXPO_PUBLIC_API_URL"]
  A -->|"request interceptor: Bearer token, Idempotency-Key"| S[("DSA API /api/*")]
  A -->|"response interceptor: 401 → refresh once → retry; map {error} → AppError"| Q
```

Rules:
1. **One endpoint module per feature**, returning domain objects (e.g. unwrap `{files, pagination}` → `{items, page, total}`); screens never see raw envelopes.
2. **Money:** treat API numbers as rupees (decimal numbers). For display use `Intl.NumberFormat('en-IN')`; do no arithmetic beyond display sums, and round with the same rule the server uses where unavoidable. Banking/credit/commission amounts already arrive as rupees (server divides paise by 100).
3. **Errors:** normalise to `AppError {status, message, details?}` from `{error}`/`{errors}`; 409/422 from statement upload carry structured bodies and must be preserved.
4. **Caching:** master data `staleTime` ≈ 5–30 min (matches the web's 5-minute cache); lists 30–60 s; invalidate on mutation by key.
5. **Pagination:** `useInfiniteQuery` against `/api/files` today; other lists after BC-03.
6. **Timeouts:** 15 s default, 60 s for uploads; PDF download 30 s.

## 5. Authentication flow (target; depends on BC-01)

```mermaid
sequenceDiagram
  participant U as User
  participant App as Mobile app
  participant SS as SecureStore
  participant API as DSA API
  U->>App: open app
  App->>SS: read refresh/access token
  alt no token
    App->>U: Login screen
    U->>App: email + password
    App->>API: POST /api/auth/login (HTTPS)
    API-->>App: access token (short) + refresh token + user
    App->>SS: store tokens
  end
  App->>API: GET /api/auth/me (Bearer)
  API-->>App: user {role}
  Note over App,API: any 401 → POST /api/auth/refresh once → retry; on failure clear SecureStore, go to Login
  U->>App: Sign out
  App->>API: POST /api/auth/logout (revoke)
  App->>SS: delete tokens + clear query cache + cached files
```

Optional: biometric (`expo-local-authentication`) to unlock the stored session on app resume. **Do not** implement any of this against the current backend (it would simply be ignored — [03](03_AUTHENTICATION_SECURITY_AUDIT.md)).

## 6. State management
- **Server state:** TanStack Query only.
- **Client state:** Zustand store (or Context) for `session`, `selectedFirmId`, `themePref`. Nothing else.
- **Form state:** React Hook Form (local to the screen).
- **Do not** store derived financial values; recompute from the server response or re-fetch.

## 7. Navigation structure (Expo Router)

```mermaid
flowchart TB
  Root["_layout (providers + auth gate)"] --> Auth["(auth)/login"]
  Root --> App["(app) tabs"]
  App --> Home["Home — KPIs, quick links"]
  App --> Files["Files — list → [id] → new/edit sheets"]
  App --> Inv["Invoices — list → [id] → PDF viewer · (new: P2)"]
  App --> Acc["Accounts — list → [invoiceId] (read; edit: P2)"]
  App --> More["More — Reports, Banking, Compliance (P2) · Profile · Sign out"]
```
Deep links (`dsa://files/26-BLX-001`, `dsa://invoices/<uuid>`) become possible and are useful for push notifications.

## 8. File upload / download / PDF viewing

| Need | Approach | Notes from the existing API |
|---|---|---|
| Download invoice PDF | `FileSystem.downloadAsync(url, cacheUri, {headers:{Authorization}})` → open with the OS viewer via `expo-sharing`/`Linking`, or in-app viewer | `GET /api/invoices/:id/pdf` returns `attachment`; fine for download, not for WebView embedding (BC-21 optional) |
| In-app PDF view (Phase 2) | `react-native-pdf` (needs a dev build) or system viewer; avoid pdf.js in WebView | web uses `pdfjs-dist` — not portable |
| Upload compliance PDF | `expo-document-picker` → `FormData` multipart field **`file`** + `firm_id, fy, category, document_type, period` | `POST /api/compliance/documents`, 15 MB, must be a real PDF (magic bytes checked) |
| Upload commission invoice | picker/camera → field **`file`** (pdf/png/jpg ≤ 10 MB) | `POST /api/commissions/:id/file` |
| Upload bank statement | **Desktop-first.** If ever: field **`statement`**, PDF ≤ 15 MB, handle 409/422 | `POST /api/banking/accounts/:id/upload-statement` |
| Cache hygiene | store downloads under `FileSystem.cacheDirectory/dsa/`; delete on logout and on a size cap | files contain financial data |

## 9. Error-handling strategy
- Single `AppError` type; global Query `onError` shows a toast; forms show field-level messages from `errors[]` when present (files/invoices).
- Distinguish: **network** (offline banner + retry), **401** (refresh → login), **403** (hide/disable action), **409/422** (domain conflicts — show server message), **5xx** (generic message; log with request id when backend adds one).
- Never display raw server strings that may include SQL (the backend currently can return `err.message`, R-18): map 5xx to a generic message in the client.
- Crash/error reporting (Sentry or equivalent) **[Rec]**, scrubbed of PII.

## 10. Notifications architecture (requires BC-12)
```mermaid
flowchart LR
  App["Mobile app<br/>expo-notifications"] -->|"register Expo push token"| API["POST /api/devices (new)"]
  Ev["Server event: approval requested, payment recorded…"] --> Sender["Backend notifier (new)"] --> Expo["Expo Push Service"] --> App
  App -->|"tap → deep link"| Screen["files/[id] or invoices/[id]"]
```
No device registry, event bus, or sender exists today [V]. Treat push as Phase 2 and confirm which events matter.

## 11. Offline strategy
- **Read-only offline** for lists/details already fetched: persist the Query cache (AsyncStorage/MMKV), show "last updated" and an offline banner.
- **No offline writes for money-affecting actions** (invoices, credits, disbursements, ledger): no idempotency, numbering is server-assigned, and no conflict detection exists (R-08, R-16). Forms are disabled offline with a clear message.
- Optionally queue low-risk writes (file remarks/status) **only after** BC-09 (optimistic concurrency) exists.
- Clear persisted cache on logout.

## 12. Security considerations
- HTTPS only; no cleartext exceptions in production builds.
- Tokens only in SecureStore; no tokens/PII in logs or analytics; redact `Authorization` in debug output.
- `EXPO_PUBLIC_*` variables are **embedded in the bundle** — never put secrets there; API base URL is the only expected one.
- Optional certificate pinning (evaluate cost vs. operational risk of rotation).
- Screen privacy: block screenshots/app-switcher thumbnails on financial screens (`expo-screen-capture`) **[Rec]**.
- Jailbreak/root detection is out of scope unless required by policy **[U]**.
- Mask account numbers in UI by default (last 4), consistent with D-03.
- Delete cached PDFs on logout/token loss.

## 13. Environment configuration
| Variable | Where | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `app.config.ts` / EAS profile env | API base (e.g. staging vs production) |
| `EXPO_PUBLIC_ENV` | same | `development` / `staging` / `production` toggles (log level, banners) |
| EAS secrets | EAS | signing credentials, Sentry token — never in repo |

Profiles in `eas.json`: `development` (dev client, internal), `preview` (internal distribution, **staging API**), `production` (store, production API). Never point `preview` builds at production data until auth is live ([09](09_INFRASTRUCTURE_AND_DEPLOYMENT_AUDIT.md) §7).

## 14. Testing strategy
| Layer | Tooling | Targets |
|---|---|---|
| Unit | Jest | formatters, mappers, Zod schemas, error normaliser |
| Component | RNTL | design-system components, forms (RHF + Zod) |
| API contract | MSW + recorded fixtures; **plus** a contract suite run against a seeded **test** backend (needs BC-22) | every endpoint module — catches envelope drift |
| E2E | Maestro (flows: login, search file, open invoice PDF, change status) | smoke on preview builds |
| Manual | device matrix (small Android, iPhone SE-class, tablets) | touch targets, long Indian-format numbers, dark/large-text settings |
| Security | dependency audit in CI; check no secrets in bundle | |
Test data: seeded demo DB only (`scripts/seed_demo.ts` exists) — **never production data**.
