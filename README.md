# Amaken

Amaken is a restaurant reservation app. Guests sign up and book tables on a 30-minute slot grid. Staff can see every booking, and admins manage reservations and user roles.

It's a full-stack learning project. It has a Node.js/Express API, a React and TypeScript single-page app, a Docker Compose setup behind nginx and Kubernetes manifests that use the Gateway API.

## Features

- **Seat-aware booking**: each 30-minute slot has a seat limit (40 by default). MongoDB transactions and an atomic upsert prevent overbooking. Moving a reservation books the new slot before it releases the old one.
- **Authentication**: short-lived JWT access tokens (15 min) and rotating refresh tokens (30 days) in an `httpOnly` cookie. Refresh tokens are stored hashed, and if a used token is replayed, every token in its family is revoked. `logout-all` ends every session for the user.
- **Roles**: `user`, `moderator` and `admin`. Users manage their own reservations. Moderators and admins see all of them. Admins can edit or delete any reservation and assign roles.
- **Security hardening**: helmet, a strict CSP from nginx, a CORS allowlist, per-route rate limiting (shared through Redis when it's available), a 10 kB body limit, bcrypt, non-root read-only containers and a `trust proxy` hop count set from the environment.
- **Operations**: liveness and readiness endpoints, graceful shutdown and zero-downtime rolling updates on Kubernetes.

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Node.js, Express 5, MongoDB (Mongoose 9), jsonwebtoken, bcryptjs, Luxon |
| Frontend | React 19, TypeScript (strict), Vite, Redux Toolkit and RTK Query, React Router, plain CSS |
| Infrastructure | Docker (multi-stage builds), Docker Compose, nginx (unprivileged), Redis, Kubernetes with Envoy Gateway |

## Repository layout

```
.
├── server/              # REST API (Express + MongoDB). See server/README.md
├── amaken-frontend/     # React + TypeScript SPA, Dockerfile and nginx config
├── k8s/                 # Kubernetes manifests and helper scripts
├── compose.yaml         # Mongo (replica set) + backend + web (nginx)
└── PROJECT_STATUS.md    # Detailed design notes, history and roadmap
```

## Architecture

```
Browser ──▶ nginx (web) ──┬──▶ static React build
                          └──▶ /api/* ──▶ backend (Express) ──▶ MongoDB (replica set rs0)
                                                    └──────▶ Redis (rate-limit counters, optional)
```

The app and the API share one origin behind nginx, so the app's own requests need no CORS preflight and the refresh cookie can use `sameSite: strict`. On Kubernetes, Envoy Gateway sits in front of nginx.

## Getting started

### Option 1: Docker Compose (recommended)

Prerequisites: Docker with Compose v2, and port 80 free on your machine.

1. Create a `.env` file in the repository root with a JWT secret. Compose won't start without it.

   ```bash
   echo "JWT_SECRET=$(openssl rand -hex 64)" > .env
   ```

2. Build and start the stack:

   ```bash
   docker compose up --build -d
   ```

   The MongoDB healthcheck initiates the single-member replica set on first start.

3. Seed the roles. Run this once for each new database volume:

   ```bash
   docker compose exec backend node seeds/roles.js
   ```

4. Open <http://localhost>.

Stop the stack with `docker compose down`. Add `-v` to delete the database volume too.

### Option 2: Local development

Prerequisites: Node.js 24 (the version the Docker images use) and a MongoDB **replica set**, because the server uses transactions. For example, use MongoDB Atlas, or run `mongod --replSet rs0` and call `rs.initiate()` once.

**Backend**

```bash
cd server
npm install
```

Create `server/.env`. It's loaded only when `NODE_ENV` isn't `production`:

```env
DB_URL=mongodb://127.0.0.1:27017/amaken?replicaSet=rs0
JWT_SECRET=replace-with-a-long-random-string
ALLOWED_ORIGIN=http://localhost:5173
```

```bash
npm run seed     # creates the user / moderator / admin roles (safe to re-run)
npm start        # http://localhost:8080
```

**Frontend**

```bash
cd amaken-frontend
npm install
echo "VITE_API_URL=http://localhost:8080" > .env
npm run dev      # http://localhost:5173
```

Other scripts: `npm run typecheck`, `npm run lint` and `npm run build`. The build type-checks first.

### Option 3: Kubernetes

The manifests in `k8s/` target a single-node cluster such as Docker Desktop's Kubernetes. Images are built locally and used with `imagePullPolicy: IfNotPresent`.

1. Install [Envoy Gateway](https://gateway.envoyproxy.io/) with Helm. It provides the Gateway API controller.
2. Build the images with the tags the manifests use:

   ```bash
   docker build -t amaken-backend:0.4.1 ./server
   docker build -t amaken-frontend:0.1.0 --build-arg VITE_API_URL="" ./amaken-frontend
   ```

3. Generate secrets. The script writes them to `k8s/secrets/`, which is git-ignored:

   ```bash
   ./k8s/make-secrets.sh
   kubectl apply -f k8s/00-namespace.yaml
   kubectl -n amaken create secret generic mongo-credentials --from-env-file=k8s/secrets/mongo.env
   kubectl -n amaken create secret generic backend-secrets   --from-env-file=k8s/secrets/backend.env
   kubectl -n amaken create secret generic redis-credentials --from-env-file=k8s/secrets/redis.env
   kubectl -n amaken create secret generic mongo-keyfile     --from-literal=keyfile="$(openssl rand -base64 756)"
   ```

4. Apply the manifests:

   ```bash
   kubectl apply -f k8s/
   ```

5. Initiate the replica set once, using the member name `mongo-0.mongo.amaken.svc.cluster.local:27017`, then seed the roles from a backend pod:

   ```bash
   kubectl -n amaken exec deploy/backend -- node seeds/roles.js
   ```

6. Open <http://localhost>. Stop Docker Compose first so port 80 is free.

`k8s/check-slots.sh` checks that each slot's booked seat count matches the sum of its reservations.

## Configuration

### Backend

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DB_URL` | Yes | | MongoDB connection string (must point to a replica set) |
| `JWT_SECRET` | Yes | | Secret used to sign access tokens |
| `ALLOWED_ORIGIN` | Yes | | Allowed CORS origins, comma-separated |
| `PORT` | No | `8080` | HTTP port |
| `NODE_ENV` | No | | `production` skips `.env`, enables Secure cookies and uses `combined` logs |
| `TRUST_PROXY` | No | `false` | Number of proxy hops, or a subnet list. `true` is rejected at startup |
| `REDIS_URL` | No | | Redis for shared rate-limit counters. Without it, counters are kept in memory |
| `SLOT_CAPACITY` | No | `40` | Maximum guests per 30-minute slot |
| `RESTAURANT_TIMEZONE` | No | `Europe/Rome` | Time zone of the restaurant |

### Frontend (build time)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `''` | API base URL. Use `http://localhost:8080` in dev, and leave it empty behind nginx |
| `VITE_RESTAURANT_TIMEZONE` | `Europe/Rome` | Must match the backend's `RESTAURANT_TIMEZONE` |

Vite variables are baked into the bundle at build time. They're public, so never put secrets in them.

## API overview

Authenticated requests send the access token in the `x-access-token` header, and requests need credentials enabled so the refresh cookie is sent.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Register |
| `POST` | `/api/auth/signin` | Public | Log in. Returns `accessToken` and sets the refresh cookie |
| `POST` | `/api/auth/refresh` | Refresh cookie | Rotate the refresh token and get a new access token |
| `POST` | `/api/auth/logout` | Refresh cookie | End the current session |
| `POST` | `/api/auth/logout-all` | User | End all sessions |
| `GET` | `/api/auth/me` | User | Current user |
| `GET` `POST` | `/api/reservation` | User | List (paginated, `from`/`to` filters) or create your reservations |
| `GET` `PUT` `DELETE` | `/api/reservation/:id` | User (owner) | View, edit or cancel one of your reservations |
| `GET` | `/api/reservation/staff` | Moderator, admin | All reservations |
| `GET` | `/api/reservation/admin/:id` | Moderator, admin | View any reservation |
| `PUT` `DELETE` | `/api/reservation/admin/:id` | Admin | Edit or delete any reservation |
| `GET` | `/api/users` | Admin | List users |
| `PUT` | `/api/user/:id/roles` | Admin | Replace a user's roles |
| `GET` | `/health/live`, `/health/ready` | Public | Liveness and readiness (readiness checks the DB) |

For request bodies, validation rules, error formats and rate limits, see [`server/README.md`](server/README.md).

### Creating the first admin

New accounts always get the `user` role. To promote the first admin, update the user directly in MongoDB:

```js
// mongosh
use amaken
const admin = db.roles.findOne({ name: 'admin' })
db.users.updateOne({ username: 'yourname' }, { $set: { roles: [admin._id] } })
```

After that, the admin can assign roles from the app's **Users** page.

## Roadmap

- [x] REST API with JWT and refresh-token rotation
- [x] React + TypeScript frontend
- [x] Docker Compose deployment behind nginx
- [x] Kubernetes (Gateway API, Redis, Mongo replica set and transactions)
- [ ] Split into microservices (auth and reservations first)
- [ ] HTTPS and HSTS
- [ ] Automated tests
- [ ] A license

See [`PROJECT_STATUS.md`](PROJECT_STATUS.md) for design decisions and known limitations.
