# Amaken — Frontend

The web app for Amaken, a restaurant reservation app. It's a React and TypeScript single-page app built with Vite. It talks to the REST API in [`../server`](../server), and the [root README](../README.md) explains how to run the whole stack.

## Features

- **Accounts**: sign up, log in and log out. The session is restored on page load from the refresh cookie.
- **Reservations**: list, create, edit and cancel your own bookings. Times are on 30-minute slots in the restaurant's time zone.
- **Staff view** (moderators and admins): every reservation, with the user who made it, filtered by date and paginated.
- **Admin**: edit or delete any reservation, and search users and change their roles.
- **Route guards**: `RequireAuth`, `RequireRole` and `GuestOnly`. After logging in, you return to the page you were trying to reach.

## Tech stack

| Area | Technology |
| --- | --- |
| UI | React 19, plain CSS (no UI framework) |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`) |
| State and data | Redux Toolkit and RTK Query |
| Routing | React Router (declarative mode) |
| Build | Vite |
| Linting | ESLint with `typescript-eslint` and the React Hooks rules |
| Serving | nginx (unprivileged) in Docker |

## Project structure

```
src/
├── api/
│   ├── client.ts        # fetch wrapper: access token, auto-refresh, ApiError, session-expired hook
│   └── apiSlice.ts      # RTK Query endpoints for reservations, staff and users
├── app/                 # Redux store and typed hooks
├── auth/                # auth slice (thunks and selectors), useAuth, login and signup forms
├── routes/guards.tsx    # RequireAuth / RequireRole / GuestOnly
├── reservations/        # list, new and edit pages
├── staff/               # all-reservations page
├── admin/               # users and roles page
├── components/          # FormField, Pagination, DeleteReservationButton
├── hooks/               # useDebouncedValue, useFormValues
├── types/api.ts         # shared API types
├── util/                # error helpers, formatting, query params
├── config.ts            # restaurant time zone
├── App.tsx              # routes
└── main.tsx             # store, session restore, render
```

## Routes

| Path | Access | Page |
| --- | --- | --- |
| `/login`, `/signup` | Logged out only | Log in or sign up |
| `/reservations` | Logged in | Your reservations |
| `/reservations/new` | Logged in | New reservation |
| `/reservations/:id/edit` | Logged in | Edit your reservation |
| `/staff` | Moderator, admin | All reservations |
| `/staff/reservations/:id/edit` | Admin | Edit any reservation |
| `/admin/users` | Admin | Users and roles |

## How authentication works

- The access token is kept **only in memory**, never in `localStorage`. A page reload clears it on purpose.
- On startup, `restoreSession` calls `POST /api/auth/refresh`. The `httpOnly` refresh cookie is sent automatically and a new access token comes back.
- Before each request, `client.ts` refreshes the token if it expires within 30 seconds. Requests that arrive at the same time share one refresh, so the backend's token-reuse detection isn't triggered.
- Only a `401` from `/refresh` ends the session. Being offline, a `429` or a `500` doesn't log you out.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 24
- The backend running on `http://localhost:8080` with `ALLOWED_ORIGIN=http://localhost:5173`. See [`../server/README.md`](../server/README.md)

### Install and run

```bash
cd amaken-frontend
npm install
echo "VITE_API_URL=http://localhost:8080" > .env
npm run dev          # http://localhost:5173
```

### Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve the production build locally |

### Environment variables

Vite variables are **baked into the bundle at build time**. They're public, so never put secrets in them, and changing one means rebuilding.

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `''` | API base URL. Use `http://localhost:8080` for `npm run dev`. Leave it empty behind nginx, so requests go to the relative `/api` on the same origin |
| `VITE_RESTAURANT_TIMEZONE` | `Europe/Rome` | Must match the backend's `RESTAURANT_TIMEZONE` |

## Docker and nginx

The `Dockerfile` builds in two stages:

1. **Build**: `node:24-alpine` runs `npm ci` and `npm run build`. A type error fails the image build.
2. **Serve**: `nginxinc/nginx-unprivileged` (UID 101, port 8080) serves only `dist/`.

```bash
docker build -t amaken-frontend --build-arg VITE_API_URL="" .
```

`nginx.conf` is the Docker Compose configuration:

- It proxies `/api/` to `backend:8080` unchanged, with `X-Forwarded-*` headers. It re-resolves the backend's address every 10 seconds, so a recreated backend container doesn't cause 502 errors.
- `/assets/` is cached for one year (`immutable`). Everything else falls back to `index.html` with `no-cache`, for client-side routing.
- Static responses get the security headers from `security-headers.conf`: a strict CSP (`default-src 'self'`), `nosniff`, `X-Frame-Options: DENY`, a Referrer-Policy, a Permissions-Policy and COOP.

On Kubernetes, a separate nginx config is mounted from the `web-nginx-conf` ConfigMap in [`../k8s/30-web.yaml`](../k8s/30-web.yaml).
