# Amaken — Project Status

**Purpose of this document:** a self-contained snapshot of the project so a new chat can pick up work without re-reading the full history. Paste or attach this at the start of a new conversation.

**Project goal:** a learning project. Build a reservations back end (done), then a React front end (in progress), then deploy with Docker + nginx, then Kubernetes, then split into microservices. The person working on this is a software engineer who wants to understand *why* at every step, not just get working code — explanations should precede or accompany solutions, one piece at a time.

---

## 1. Tech stack

**Backend:** Node.js, Express, MongoDB (Mongoose), JWT + refresh-token auth, `bcryptjs`, `http-errors`, `helmet`, `cors`, `express-rate-limit`, `luxon` (date/time handling).

**Frontend:** React (Vite) + **TypeScript 6.0** (strict), Redux Toolkit + RTK Query, `react-router` v8 (declarative mode), plain CSS, no UI framework by choice (learning fundamentals). ESLint with `typescript-eslint`.

**Planned later:** Docker, nginx (reverse proxy), Kubernetes, then a split into microservices (likely auth vs. reservations as the first cut).

---

## 2. Repository structure (backend)

```
app/
  controllers/
    auth.controller.js
    reservations.controller.js
  middleware/
    authJwt.js
  models/
    user.js
    role.js
    reservation.js
    refreshToken.js
    slot.js
  routes/
    auth.routes.js
    user.routes.js
    reservations.routes.js
  services/
    availability.js       // slot capacity logic (takeSeats/releaseSeats)
    tokens.js              // signAccessToken, issueRefreshToken, rotateRefreshToken, revokeByToken
  utils/
    datetime.js            // combineDateTime(date, time, zone) using luxon
    wrap.js                // async route wrapper: wrap(fn) => (req,res,next) => ...catch(next)
config/
  auth.config.js           // { secret } from process.env.JWT_SECRET, throws if missing
  env.js                   // requireEnv() helper; dbUrl, allowedOrigins
  booking.js               // CAPACITY, SLOT_MINUTES, TIMEZONE
app.js
```

## 3. Repository structure (frontend, `amaken-fronted/`)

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
.env                 // VITE_API_URL=http://localhost:8080 (or whatever port the backend runs on)
```

---

## 4. Backend: environment variables (`.env`, never committed)

```
DB_URL=mongodb://127.0.0.1:27017/amaken
JWT_SECRET=<64-byte random hex, generated with crypto.randomBytes(64).toString('hex')>
ALLOWED_ORIGIN=http://localhost:5173       # must exactly match frontend origin, no trailing slash
SLOT_CAPACITY=40                            # max guests per 30-min slot, optional, defaults to 40
RESTAURANT_TIMEZONE=Europe/Rome             # optional, defaults to Europe/Rome
NODE_ENV=development                        # "production" disables dotenv loading + enables secure cookies
```

A `.env.example` with placeholder values should exist in the repo; the real `.env` is gitignored.

## 5. Frontend: environment variables

```
VITE_API_URL=http://localhost:8080   # must match backend's actual port
```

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

**Follow-up full review** (after the 16 numbered problems): added explicit date+time input handling (clients send separate `date: "YYYY-MM-DD"` and `time: "HH:mm"` strings, combined server-side via `luxon` in the restaurant's fixed IANA time zone — `config/booking.js`'s `TIMEZONE`, defaulting to `Europe/Rome` — never the client's own zone, to avoid DST ambiguity), and implemented the previously-skipped **in-place reservation edit** that can move a reservation to a new date/time/people count: it's a single atomic "move" (claim new slot → save → release old slot, with rollback if the save fails), while pure contact-detail edits (name/phone/email/event) never touch slot accounting at all.

## 7. Backend: known small items flagged but not yet re-verified by the user

- A `User.upadateOne` typo in `logoutAll` was flagged (should be `updateOne`) — **confirm this was fixed**, it would throw `TypeError` on every "log out everywhere" call.
- Automated tests were proposed as an optional "bonus" topic and not yet started — currently everything has been verified manually via curl/Postman/mongosh per-problem.
- `trust proxy` is not yet configured — will matter once nginx sits in front (Docker/nginx stage).

## 8. Backend: API reference (current)

**Auth** (`/api/auth`):
- `POST /signup` — `{ username, email, password }` → 201. No roles accepted from client.
- `POST /signin` — `{ username, password }` → `{ _id, username, email, roles, accessToken }` + sets refresh cookie.
- `GET /me` — (auth required) → `{ _id, username, email, roles }`. **Added during frontend work** to support session recovery on page reload.
- `POST /refresh` — no body; reads refresh cookie → `{ accessToken }` + rotates refresh cookie.
- `POST /logout` — (reads refresh cookie) → 204, revokes that one session.
- `POST /logout-all` — (auth required) → 204, revokes all sessions for the user + bumps `tokenVersion`.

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

## 11. Roadmap after the frontend is complete

1. **Docker + nginx** — containerize backend, frontend build, and MongoDB; learn nginx as a reverse proxy; revisit `trust proxy` and CORS config for a proxied setup.
2. **Kubernetes** — same containers, learn replicas, health checks (the `/health` endpoint already exists for this), secrets management, service discovery.
3. **Microservices** — split the monolith, most likely into an auth service and a reservations service, once the pain points of a single deployable app have been felt firsthand.

## 12. Working style for this project

The person wants to learn, not just receive working code. Established pattern throughout: one problem/piece at a time — explain *why* something is a problem, the relevant best practice/principle, then the solution, then how to test/verify it. Questions about underlying mechanisms (how JWTs work, closures, hooks, CORS, TTL indexes, etc.) are answered in depth when asked. Prefer this style continuing into the Docker/Kubernetes/microservices stages.