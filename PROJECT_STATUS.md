# Amaken — Project Status

**Purpose of this document:** a self-contained snapshot of the project so a new chat can pick up work without re-reading the full history. Paste or attach this at the start of a new conversation.

**Project goal:** a learning project. Build a reservations back end (done), then a React front end (done), then deploy with Docker + nginx (done), then Kubernetes (done), then split into microservices (**next**). The person working on this is a software engineer who wants to understand *why* at every step, not just get working code — explanations should precede or accompany solutions, one piece at a time.

---

## 1. Tech stack

**Backend:** Node.js, Express, MongoDB (Mongoose), JWT + refresh-token auth, `bcryptjs`, `http-errors`, `helmet`, `cors`, `express-rate-limit` (+ `rate-limit-redis` and `redis` for a shared store), `luxon` (date/time handling). MongoDB runs as a replica set; seat accounting uses transactions.

**Frontend:** React (Vite) + **TypeScript 6.0** (strict), Redux Toolkit + RTK Query, `react-router` v8 (declarative mode), plain CSS, no UI framework by choice (learning fundamentals). ESLint with `typescript-eslint`.

**Deployment (done):** Docker (multi-stage images), Docker Compose, nginx (`nginxinc/nginx-unprivileged`) as reverse proxy + static file server. See §13.

**Kubernetes (done):** Docker Desktop Kubernetes (single node), manifests in `k8s/`, Gateway API with Envoy Gateway (Helm), Redis, MongoDB replica set. See §14.

**Planned later:** a split into microservices (likely auth vs. reservations as the first cut).

---

## 2. Repository structure

Git repo root is `~/something` (one repo, both apps):

```
compose.yaml          // runs mongo (replica set rs0) + backend + web (nginx + built frontend) — see §13
k8s/                  // Kubernetes manifests + scripts — see §14 (k8s/secrets/ is git-ignored)
.env                  // JWT_SECRET only, read by Compose for ${...} substitution (gitignored)
PROJECT_STATUS.md
server/               // backend
amaken-frontend/      // frontend (renamed from "amaken-fronted" on 2026-12-05; commit with `git add -A` so Git records the rename)
```

### Backend (`server/`)

```
bin/www                // entry point (CMD): creates the HTTP server, graceful SIGTERM/SIGINT shutdown
server.js              // Express app: helmet, cors, trust proxy, morgan, rate limiters, routes, /health/*, error handler
app/
  config/
    env.config.js      // requireEnv(); dbUrl, allowedOrigins, trustProxy (parseTrustProxy rejects "true")
    redis.js           // optional Redis client (only if REDIS_URL is set); disableOfflineQueue, error listener
    auth.config.js     // { secret } from JWT_SECRET, throws if missing
    booking.config.js  // CAPACITY (SLOT_CAPACITY), SLOT_MINUTES, TIMEZONE (RESTAURANT_TIMEZONE)
  controllers/         // auth, reservations, setRole, user
  middleware/          // authJwt.js, errorhandler.js, index.js
  models/              // user, role, reservation, refreshToken, slot, index
  routes/              // auth, user, reservations
  services/            // availability.service.js (takeSeats/releaseSeats), token.service.js,
                       // applyEdit.service.js, paginatedList.service.js
  utils/               // datetime.js (combineDateTime via luxon), wrap.js, pagination.js, publicUser.js
seeds/roles.js         // idempotent upsert of user/moderator/admin roles (`npm run seed`)
Dockerfile, .dockerignore
```

## 3. Repository structure (frontend, `amaken-frontend/`)

All source is TypeScript (`.ts`/`.tsx`); `npm run typecheck` runs `tsc --noEmit`, and `npm run build` typechecks before `vite build`.

```
src/
  api/
    client.ts        // publicApi<T>() for signin/signup, api<T>() for authenticated calls (token + auto-refresh), ApiError, session-expired handler
    apiSlice.ts      // RTK Query createApi with a custom base query wrapping client.ts; reservations/staff/users endpoints + tags
  app/
    store.ts         // configureStore; exports RootState, AppDispatch
    hooks.ts         // useAppDispatch / useAppSelector (typed via .withTypes)
  auth/
    authSlice.ts     // restoreSession, login, signup, logout, refreshUser thunks; expireSession; selectors
    useAuth.ts       // convenience hook over the auth slice
    LoginForm.tsx, SignupForm.tsx
  routes/guards.tsx  // RequireAuth / RequireRole / GuestOnly
  reservations/      // ReservationsPage, NewReservationPage, EditReservationPage
  staff/StaffPage.tsx
  admin/UsersPage.tsx
  components/        // DeleteReservationButton, FormField, Pagination
  hooks/             // useDebouncedValue, useFormValues
  types/api.ts       // shared API types: PublicUser, RoleName, Reservation, StaffReservation, NewReservation, Scope, paginated responses, ApiErrorPayload
  util/              // errors.ts (isApiErrorPayload type guard, errorMessage), format.ts, params.ts
  config.ts, vite-env.d.ts, App.tsx, Layout.tsx, main.tsx
tsconfig.json        // strict, noUncheckedIndexedAccess, verbatimModuleSyntax, types: ["vite/client"]
.env                 // VITE_API_URL=http://localhost:8080 — only for `npm run dev` (Vite dev server)
Dockerfile           // multi-stage: node build → nginx-unprivileged serve
nginx.conf           // reverse proxy + SPA fallback + caching (see §13)
security-headers.conf// CSP etc., included per location
.dockerignore
```

---

## 4. Backend: environment variables

Two contexts, deliberately different:

**Local `npm start`** — `server/.env` (gitignored), loaded by dotenv only when `NODE_ENV !== "production"`:
```
DB_URL=mongodb+srv://...                    # currently points to MongoDB Atlas
JWT_SECRET=<64-byte random hex>
ALLOWED_ORIGIN=http://localhost:5173        # Vite dev server origin, exact match, no trailing slash
SLOT_CAPACITY=40                            # optional, default 40
RESTAURANT_TIMEZONE=Europe/Rome             # optional, default Europe/Rome
```

**Docker Compose** — values set in `compose.yaml` (`environment:`), dotenv is skipped (`NODE_ENV=production`):
```
NODE_ENV=production                         # skips dotenv, enables Secure cookies
DB_URL=mongodb://mongo:27017/amaken?replicaSet=rs0   # the mongo container (single-member replica set)
JWT_SECRET=${JWT_SECRET}                    # from ~/something/.env (a different secret from server/.env)
ALLOWED_ORIGIN=http://localhost             # same-origin behind nginx; still required by requireEnv
TRUST_PROXY=1                               # one proxy hop (nginx); unset = false
                                            # no REDIS_URL → rate limiters use in-memory counters
```

**Kubernetes** — ConfigMap `backend-config` (in Git) + Secret `backend-secrets` (from git-ignored `k8s/secrets/backend.env`):
```
NODE_ENV=production
ALLOWED_ORIGIN=http://localhost
TRUST_PROXY=2                               # Envoy Gateway + nginx
SLOT_CAPACITY=40
RESTAURANT_TIMEZONE=Europe/Rome
JWT_SECRET=<generated>                      # Secret
DB_URL=mongodb://amaken_app:<pw>@mongo-0.mongo:27017/amaken?replicaSet=rs0   # Secret, least-privilege user
REDIS_URL=redis://:<pw>@redis:6379          # Secret
```

`.env.example` does **not** exist yet in `server/` — still worth adding (placeholders only).

## 5. Frontend: environment variables

Vite variables are **baked into the bundle at build time** (public — never secrets; changing them means rebuilding the image).
```
VITE_API_URL                 # dev: http://localhost:8080 ; Docker build arg: "" (relative /api, same-origin)
VITE_RESTAURANT_TIMEZONE     # optional, default Europe/Rome
```
`client.ts` uses `import.meta.env.VITE_API_URL ?? ''` so a missing value can't produce `"undefined/api/..."`.

---

## 6. Backend: completed work (chronological problem list)

All of these were found and fixed through a line-by-line security/design review of an initial Express + MongoDB reservations API. Each one was explained in depth (why it's a problem, best practice, solution, how to test) — that detail isn't repeated here, just the outcome, so a new chat knows what's already solid.

1. **Privilege escalation on signup** — `req.body.roles` was trusted directly, letting anyone register as admin. Fixed: signup always assigns the `user` role; promotion happens through a separate protected endpoint (`setRole`, admin-only).
2. **`ERR_HTTP_HEADERS_SENT` crash** — caused by code running after `res.json()` (a stray `uuid.stringify` call on a Mongo `_id`). Fixed, plus the central error handler now checks `res.headersSent` before writing.
3. **BOLA/IDOR: any user could delete any reservation** — `deleteResevation` didn't check ownership. Fixed: ownership check is now part of the DB query (`findOneAndDelete({ _id, user })`), returns 404 either way (doesn't leak existence).
4. **Mass assignment** — `{ ...req.body }` let clients overwrite `user` or inject operators like `$unset`. Fixed with an explicit field allowlist (`pickAllowed`/`pickContactFields`) and `{ $set: data }`.
5. **No validation on Reservation model** — accepted empty/negative/malformed data; phone numbers stored as `Number` lost leading zeros. Fixed with proper Mongoose validators (`required`, `min`/`max`, regex, correct types) and a central error handler translating `ValidationError`/`CastError` to 400s.
6. **Duplicate user accounts** — no unique index; a check-then-insert approach would race. Fixed with `unique: true` indexes on `username`/`email` (normalized to lowercase) and handling Mongo's `11000` duplicate-key error as 409.
7. **Password handling** — `select: false` on `password` (and explicit `.select('+password')` only in signin); upgraded `hashSync`→async `bcrypt.hash` with cost 12; added length validation; signin now does a constant-time-ish comparison (dummy hash) and returns the same message for "user not found" vs "wrong password" to avoid username enumeration via timing/messages.
8. **Rate limiting misconfigured** — one global limiter (15 req/15min) applied to everything, including static assets, with no distinction between login attempts and normal traffic. Fixed with separate limiters: generous general API limit, strict signin limit (`skipSuccessfulRequests: true`), strict signup limit. Noted `trust proxy` consideration for later deployment behind nginx.
9. **Dead `express-session` config + hardcoded secret fallback** — removed unused session middleware entirely (auth is JWT-only); secrets now come only from env vars with fail-fast validation (`requireEnv`), no insecure fallback string.
10. **Inconsistent error handling** — raw `err.message` leaked to clients (stack traces, Mongo internals), wrong status codes everywhere. Fixed with one central Express error handler (`app.js`) that maps `ValidationError`→400, `CastError`→400, Mongo `11000`→409, everything else→500 with a generic message (full detail only logged server-side). Controllers now just `throw createError(...)` via a `wrap()` helper, no per-handler try/catch.
11. **Duplicate relationship storage** — `User.reservations` array duplicated what `Reservation.user` already encoded, causing sync bugs on create/delete. Removed the array entirely; `Reservation.user` (indexed) is now the single source of truth.
12. **`authJwt` middleware** — three copy-pasted role-check functions, wrong status codes (403 for missing token, 404 for deleted user), no algorithm pinning, callback-style `jwt.verify` swallowing errors. Rewritten: `verifyToken` does one query (user + populated roles), checks the user still exists, pins `algorithms: ['HS256']`; `hasRole(...roles)` is a single factory function generating `isAdmin`/`isModerator`/`isModOrAdmin`.
13. **Double bookings / no capacity control** — nothing prevented overbooking a time slot; naive check-then-write has a race condition. Fixed with a `Slot` model (one doc per 30-min slot, atomic `$inc` with a conditional `findOneAndUpdate` that only succeeds if capacity remains) — `services/availability.js` (`takeSeats`/`releaseSeats`/`assertOnSlotGrid`).
14. **No token revocation; 24h JWTs couldn't be invalidated** — implemented short-lived (15 min) access tokens + long-lived (30-day) refresh tokens stored hashed in a `RefreshToken` collection, with **rotation on every use** and **reuse detection** (replaying a used/invalid token revokes the whole token family). Added `logout` (revoke one session) and `logoutAll` (revoke all sessions + bump `user.tokenVersion`, which `verifyToken` checks so it takes effect immediately even on live access tokens). Refresh token delivered via `httpOnly`, `sameSite: strict`, path-scoped cookie; access token returned in the response body only, kept in memory on the frontend.
15. **`app.js` middleware order and leftovers** — `helmet()` registered after static files (so some responses lacked security headers); unused EJS/session/view-engine code; implicit large body-size limits. Fixed: `helmet()` first, explicit `express.json({ limit: '10kb' })`, removed unused packages/routes, added a `/health` endpoint, mongoose connection failure now exits the process instead of failing silently.
16. **Unbounded list endpoints** — `GET /api/reservation/staff` returned the entire collection with no limit. Fixed with offset pagination (`page`/`limit`, capped at 100, max page 10000), a `from`/`to` date-range filter, a stable sort (`{ date: 1, _id: 1 }` — `_id` breaks ties so paging doesn't skip/duplicate rows), and a compound index to support it. Response shape is now `{ data, page, limit, total, totalPages }` for both the user's own list and the admin list.

**Follow-up full review** (after the 16 numbered problems): added explicit date+time input handling (clients send separate `date: "YYYY-MM-DD"` and `time: "HH:mm"` strings, combined server-side via `luxon` in the restaurant's fixed IANA time zone — `config/booking.js`'s `TIMEZONE`, defaulting to `Europe/Rome` — never the client's own zone, to avoid DST ambiguity), and implemented the previously-skipped **in-place reservation edit** that can move a reservation to a new date/time/people count: it's a single "move" (claim new slot → save → release old slot) — since the Kubernetes stage this runs in **one MongoDB transaction** (§14, step 8.2), while pure contact-detail edits (name/phone/email/event) never touch slot accounting at all.

## 7. Backend: small open items

- ~~`User.upadateOne` typo in `logoutAll`~~ — verified fixed.
- ~~`trust proxy` not configured~~ — done in the Docker/nginx stage (§13, step 5).
- `package.json` still lists `express-session` as a dependency although it's no longer used — can be removed.
- Two simultaneous edits of the *same* reservation can both compute from stale values (it is loaded before the transaction starts). Fix: `optimisticConcurrency: true` on the Reservation schema.
- Initial-connection timeout for Redis at startup: the client retries forever, so a missing Redis shows up as an endless "starting" Pod instead of a clear error.
- Automated tests were proposed as an optional "bonus" topic and not yet started — currently everything has been verified manually via curl/Postman/mongosh per-problem.

## 8. Backend: API reference (current)

**Auth** (`/api/auth`):
- `POST /signup` — `{ username, email, password }` → 201. No roles accepted from client.
- `POST /signin` — `{ username, password }` → `{ _id, username, email, roles, accessToken }` + sets refresh cookie.
- `GET /me` — (auth required) → `{ _id, username, email, roles }`. **Added during frontend work** to support session recovery on page reload.
- `POST /refresh` — no body; reads refresh cookie → `{ accessToken }` + rotates refresh cookie.
- `POST /logout` — (reads refresh cookie) → 204, revokes that one session.
- `POST /logout-all` — (auth required) → 204, revokes all sessions for the user + bumps `tokenVersion`.

**Health** (not under `/api`, so **not** exposed through nginx; used by container healthchecks / probes):
- `GET /health/live` — liveness: always `{ status: 'ok' }` if the process answers.
- `GET /health/ready` — readiness: 200 if Mongoose is connected, otherwise 503.
- Both are excluded from morgan request logs.

**Reservations** (`/api/reservation`, all auth required unless noted):
- `GET /` — own reservations, paginated: `?page=&limit=&from=&to=`.
- `POST /` — `{ name, date, time, people, phoneNumber?, email?, event? }`.
- `PUT /:id` — contact-only fields OR `{ date, time, people }` together (moves the slot). Owner only.
- `DELETE /:id` — owner only.
- `GET /staff` — (moderator/admin) all reservations, paginated, includes `user: { username, email }`.
- `PUT /admin/:id` — (admin) same rules as owner edit, any reservation.
- `DELETE /admin/:id` — (admin) any reservation.

## 9. Frontend: completed so far

> Historical notes from the early build. File names below are the originals (`client.js`, `AuthContext.jsx`); they are now `client.ts` and `auth/authSlice.ts` — see §3 and §10 for the current state.

- Vite + React project scaffolded, Vite template content cleared out.
- `VITE_API_URL` env var set up, `.env` gitignored.
- `src/api/client.js`: two entry points —
  - `publicApi(path, options)` — for `signin`/`signup`, no token attached, no refresh attempted (these are public endpoints; a common bug caught during this build was calling `signin` through the authenticated path, which triggered a pointless refresh attempt before the login request even ran).
  - `api(path, options)` — for authenticated calls: proactively refreshes if the in-memory access token is close to expiry (reads the JWT's `exp` claim client-side, **not** trusted for security, just used to decide when to refresh early), reactively refreshes-and-retries once on a 401 (covers server-side revocation like `logoutAll`/`tokenVersion` bumps that a client-side expiry check can't predict).
  - Both use `credentials: 'include'` so the `httpOnly` refresh cookie is sent cross-origin; backend CORS must have `credentials: true` and an exact `origin` (not `*`) for this to work — **a CORS origin mismatch between `.env`'s `ALLOWED_ORIGIN` and the frontend's actual dev server origin was hit and fixed once already; worth double-checking after any port change.**
  - A single in-flight refresh is shared (`refreshing ??= ...`) so concurrent 401s don't fire multiple simultaneous refreshes, which would trigger the backend's reuse-detection and kill the session.
- `src/auth/AuthContext.jsx`: `AuthProvider` + `useAuth()` hook.
  - On mount: calls `refreshAccessToken()` then `GET /api/auth/me` to recover a session after a page reload (access token lives only in memory and is wiped on reload by design).
  - Exposes `user`, `loading` (true until the recovery attempt finishes — prevents a "flash of logged-out" on reload), `login(username, password)`, `signup(username, email, password)`, `logout()`.
- Verified: session persists correctly across a page reload (refresh cookie → new access token → `/me` → user state restored).
- Hit and resolved: "Invalid hook call" error from calling `useAuth()` inside an `onClick` handler instead of at the top of the component body — a reminder that hooks must only be called during render, never inside callbacks/conditions/loops.

## 10. Frontend: remaining steps (in planned order)

Done since this list was first written: login/signup forms, routing (react-router v8, declarative mode, `RequireAuth`/`RequireRole`/`GuestOnly` guards), Redux Toolkit + RTK Query (`apiSlice` wrapping `client.js` via a custom base query), reservations UI (paginated list, create, edit as two forms: contact-only vs. slot move, delete), staff list with restaurant-time date filters, admin users page with role management, admin edit/delete via `scope: 'own' | 'admin'`.

1. ~~**Polish**~~ — **done.** Session expiring mid-use now logs out cleanly and redirects to `/login` (via `setSessionExpiredHandler` → `expireSession`), `refetchOnFocus`/`refetchOnReconnect` enabled.
2. ~~**Auth in Redux**~~ — **done.** `AuthContext` replaced by `auth/authSlice.ts` (async thunks + selectors); a follow-up commit fixed typos that broke login, session restore and `unwrap`.
3. ~~**TypeScript**~~ — **done.** Whole frontend migrated to `.ts`/`.tsx` under `strict` + `noUncheckedIndexedAccess`; shared API shapes in `types/api.ts`, typed Redux hooks in `app/hooks.ts`, `unknown` errors narrowed through the `isApiErrorPayload` type guard in `util/errors.ts`. `tsc --noEmit` and ESLint pass clean. Original motivation: migrate the frontend to TypeScript. Motivated by several silent bugs in this build that TS would have rejected at compile time: an endpoint defined inside another endpoint's options, misspelled options (`providesTages`, `referchOnFocus`), a tag type declared as `'user'` but used as `'User'`, and a missing required prop (`canManage`). (A wrong URL string, `/api/user/` instead of `/api/users/`, is NOT something TS catches — strings are just strings; that needs a test.) Uses TypeScript 6.0, not 7: typescript-eslint doesn't support 7 yet.
4. **Next — optional: frontend tests** — Vitest + React Testing Library.

## 11. Roadmap

1. ~~**Docker + nginx**~~ — **done**, see §13.
2. ~~**Kubernetes**~~ — **done**, see §14.
3. **Microservices** — **next.** Split the monolith, most likely into an auth service and a reservations service. The Gateway's HTTPRoute can already route `/api/auth` and `/api/reservation` to different Services.

## 12. Working style for this project

The person wants to learn, not just receive working code. Established pattern throughout: one problem/piece at a time — explain *why* something is a problem, the relevant best practice/principle, then the solution, then how to test/verify it. Questions about underlying mechanisms (how JWTs work, closures, hooks, CORS, TTL indexes, etc.) are answered in depth when asked. Prefer this style continuing into the Docker/Kubernetes/microservices stages.

## 13. Deployment stage 1: Docker + nginx (completed)

**Architecture:** nginx is the single front door. Browser → `http://localhost` (host port 80 → container 8080) → nginx serves the built React app and proxies `/api/*` to `backend:8080`; backend → `mongo:27017`. Only `web` publishes a port (bound to `127.0.0.1`); backend and Mongo are reachable only on the Compose network. Same origin for app + API → no CORS for our own app, no preflights, `sameSite: strict` refresh cookie works, CSP can be strict.

**Run it:** `cd ~/something && docker compose up --build -d`, then seed roles once per new volume: `docker compose exec backend node seeds/roles.js`. Project name is fixed (`name: amaken`) so container/volume names don't depend on the folder.

**What was done, step by step** (each explained: why → best practice → solution → test):
1. **Backend image** — `node:24-alpine`, deps layer before source (cache), `npm ci --omit=dev`, `USER node`, exec-form `CMD ["node", "bin/www"]`; `.dockerignore` keeps `.env`/`.git`/`node_modules` out of the image.
2. **Compose + Mongo** — service-name DNS (`mongo`), named volume `mongo-data`, Mongo healthcheck + `depends_on: service_healthy`, `restart: unless-stopped`, `${JWT_SECRET:?…}` fail-fast; Mongo has no published port.
3. **Frontend image** — multi-stage: Node builds (`tsc` + `vite build`, type errors fail the image build), nginx serves only `dist/`. `VITE_API_URL=""` build arg.
4. **nginx reverse proxy** — `location /api/` → `proxy_pass` **without** a URI part (path forwarded unchanged — the refresh cookie is path-scoped to `/api/auth`), `X-Forwarded-*` headers; SPA fallback `try_files $uri $uri/ /index.html`; `/assets/` cached 1 year `immutable`, `index.html` `no-cache`.
5. **`trust proxy`** — `TRUST_PROXY=1` (hop count, from env). Without it every user shared nginx's IP in the rate limiters; `true` would let clients spoof `X-Forwarded-For` and bypass them (rejected at startup by `parseTrustProxy`).
6. **Hardening**
   - 6.1 **Liveness vs readiness** — `/health/live` + `/health/ready`; backend healthcheck uses `node -e fetch(...)` against readiness; `web` waits for backend healthy. Compose does **not** restart unhealthy containers (Kubernetes does).
   - 6.2 **Graceful shutdown** — `SIGTERM`/`SIGINT` handler in `bin/www`: `server.close()` (finish in-flight requests) → close Mongoose → exit 0; 10 s safety timeout < `stop_grace_period: 15s`. Before: Node as PID 1 ignored SIGTERM → SIGKILL after 10 s (exit 137).
   - 6.3 **Stale upstream IP (502)** — `resolver 127.0.0.11 valid=10s` + `upstream api_backend { zone …; server backend:8080 resolve; }` (needs nginx ≥ 1.27.3). nginx now follows backend IP changes without restarting.
   - 6.4 **Security headers** on nginx-served responses via `security-headers.conf` included in each static location (strict CSP `default-src 'self'` etc., nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP), `always` so 404s get them too, `server_tokens off`. Not added to `/api/` (Helmet owns those — avoids duplicate CSP). No HSTS until HTTPS exists. Verified with a temporary inline-script test page (DevTools-console injection is not a reliable CSP test).
   - 6.5 **Least privilege** — `nginxinc/nginx-unprivileged` (UID 101, listens on 8080); `read_only: true` on backend and web (`tmpfs: /tmp` for nginx).

**Lessons / gotchas hit along the way** (useful when debugging later):
- Inside a container `127.0.0.1` is the container itself. Native Linux Docker needs `--add-host=host.docker.internal:host-gateway`; Docker Desktop (this Mac) provides `host.docker.internal` automatically.
- `docker compose …` commands need to find `compose.yaml` (current dir or parents); Compose reads `.env` **next to `compose.yaml`** for `${…}` substitution only — it does not inject it into containers.
- A leftover `docker run` container (outside the Compose project) kept port 8080 and served Atlas data; `lsof` showed `*:8080` instead of `127.0.0.1:8080`. `docker ps` shows everything, `docker compose ps` only its project.
- nginx contexts: `upstream`/`resolver` belong at the http level (top of `conf.d/default.conf`), not inside `server`. Test before deploying: `docker compose build web && docker compose run --rm --no-deps web nginx -t`.
- `add_header` in a location **replaces** (doesn't merge) inherited headers → use an included snippet. Browsers silently drop unparsable CSP parts — check the console for violations.

**Known limitations carried into the Kubernetes stage:**
- Single backend replica → a few seconds of 502 while the backend is recreated (fix: replicas + readiness-gated rolling updates).
- Rate-limiter counters are in memory, per process → with N replicas, attackers get N× attempts (fix: shared store, e.g. Redis).
- Slot accounting can still leak seats if the process is killed hard between `takeSeats` and the save (fix: MongoDB transactions — need a replica set — or a periodic reconciliation job).
- Mongo runs without authentication (only network isolation protects it); no HTTPS yet (then HSTS); frontend config is baked in at build time (one image per environment unless runtime config injection is added).

## 14. Deployment stage 2: Kubernetes (completed)

**Cluster:** Docker Desktop's built-in Kubernetes (single node, kubeadm), context `docker-desktop`, namespace `amaken`. Images are built locally with explicit tags and are visible to the cluster (`imagePullPolicy: IfNotPresent`). Current tags: `amaken-backend:0.4.1`, `amaken-frontend:0.1.0`.

**Request path:** browser → Envoy Gateway (LoadBalancer on `localhost:80`) → Service `web` (nginx + React build, 2 replicas) → `/api/*` → Service `backend` (2 replicas) → Redis (rate limits) and `mongo-0` (replica set, transactions). Compose must be stopped (`docker compose down`) to free port 80.

**Manifests (`k8s/`):**

| File | Contents |
| --- | --- |
| `00-namespace.yaml` | Namespace `amaken` |
| `05-config.yaml` | ConfigMaps `backend-config`, `mongo-init` (creates `amaken_app` with `readWrite` on `amaken`) |
| `10-mongo.yaml` | Headless Service `mongo` (`publishNotReadyAddresses`) + StatefulSet `mongo` (`--replSet rs0 --keyFile`, keyfile initContainer, PVC 1Gi via `volumeClaimTemplates`, `db.hello()` readiness) |
| `15-redis.yaml` | Service + Deployment `redis` (password, no persistence, `maxmemory 64mb`, non-root, read-only) |
| `20-backend.yaml` | Service + Deployment `backend` (startup/liveness/readiness probes, resources, securityContext, RollingUpdate 1/0, `preStop` 5 s) |
| `30-web.yaml` | ConfigMap `web-nginx-conf` (Kubernetes nginx config, `/healthz`) + Service `web` (80 → 8080) + Deployment `web` |
| `40-gateway.yaml` | GatewayClass `eg`, Gateway `amaken` (HTTP :80), HTTPRoute `/` → `web` |
| `make-secrets.sh` | Generates `k8s/secrets/*.env` (refuses to overwrite) |
| `check-slots.sh` | Consistency check: each slot's `booked` = sum of its reservations' `people` |

**Secrets** (never in Git; created with `kubectl create secret generic … --from-env-file`): `mongo-credentials` (root + app user), `backend-secrets` (`JWT_SECRET`, `DB_URL`, `REDIS_URL`), `redis-credentials`, `mongo-keyfile`. Helm release: Envoy Gateway `v1.10.0` in `envoy-gateway-system`.

**What was done, step by step:**
1. **Core loop** — Pods, Deployments/ReplicaSets, labels and selectors, namespaces, reconciliation (`k8s/playground/hello.yaml`).
2. **Mongo with storage** — StatefulSet + headless Service + PVC; data survives Pod replacement and StatefulSet deletion.
3. **ConfigMaps and Secrets** — Mongo authentication, least-privilege app user, separate Secrets per consumer.
4. **Backend** — Service (stable ClusterIP), startup/liveness/readiness probes on `/health/live` and `/health/ready`, memory limit without CPU limit, enforced securityContext (`runAsUser: 1000` needed because `USER node` is a name).
5. **Frontend/nginx** — the Docker DNS resolver (`127.0.0.11`) doesn't exist in Kubernetes; Kubernetes uses its own nginx config from a ConfigMap (`subPath` mount) with a plain `proxy_pass http://backend:8080` (stable Service IP), plus `/healthz` that never depends on the backend.
6. **Gateway API** instead of Ingress (ingress-nginx retired March 2026); Envoy Gateway installed with Helm; `TRUST_PROXY` raised to 2.
7. **Zero-downtime rollouts** — `maxSurge: 1`, `maxUnavailable: 0`, `preStop` sleep against the endpoint-removal race, `change-cause` annotations, `rollout undo`.
8. **Remaining limitations**
   - 8.1 **Redis for rate limiting** — shared counters across replicas and rollouts; fail open (`disableOfflineQueue` + `passOnStoreError`); Redis not in readiness; startup log `Rate limiting store: redis|memory`.
   - 8.2 **Replica set + transactions** — single-member replica set (keyfile, member name `mongo-0.mongo.amaken.svc.cluster.local:27017`), `mongoose.connection.transaction()` around create, move and delete; `takeSeats` is one upsert whose `11000` means "slot full". Compose Mongo is also a replica set (healthcheck initiates it).

**Lessons / gotchas hit:** a PVC in `Terminating` was reused, so Mongo skipped initialization (wait for deletes); YAML indentation and per-document line numbers; selectors are required and immutable; `module.export` typo silently disabled Redis; malformed `REDIS_URL`; a deleted `require('mongoose')` broke graceful shutdown; a file with owner-only permissions crashed the non-root container (`EACCES`) — check images as UID 1000; BusyBox `find` lacks `-readable`; never reuse an image tag.

**Reference material:** command cheat sheet — https://claude.ai/artifact/VVsSxf81XtK6JTqV4Ax7u4 · Kubernetes study guide — https://claude.ai/artifact/DEcneVWX7wghh3JAmwaEk8

**Known limitations carried into the microservices stage:**
- Single-member replica set: transactions work, but no failover (3 members needed for high availability).
- Replica set initiation is a manual one-time step (an operator or a Job would automate it).
- No HTTPS yet (then HSTS, and `X-Forwarded-Proto` matters); real client IP behind a cloud load balancer needs `externalTrafficPolicy: Local` or the PROXY protocol.
- Two nginx configs (image for Compose, ConfigMap for Kubernetes) can drift — candidate for Kustomize/Helm.
- Optimistic concurrency on reservation edits (§7).
