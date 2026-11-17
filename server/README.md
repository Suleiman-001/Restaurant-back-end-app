# Amaken — Server

The REST API for Amaken, a restaurant reservation app. Built with Node.js, Express 5 and MongoDB. The frontend is in [`../client`](../client).

> **Status:** Work in progress.

## Features

- **JWT authentication** with short-lived access tokens (15 min) and rotating refresh tokens (30 days) stored in an `httpOnly` cookie
  - Refresh tokens are stored hashed (SHA-256). Each one can be used once. If a used token is replayed, every token in its family is revoked
  - `logout-all` revokes every session for a user by bumping their `tokenVersion`
- **Role-based access** with three roles: `user`, `moderator`, `admin`
- **Reservations** that are checked against seat capacity
  - Bookings start on a 30-minute slot grid
  - Each slot has a seat limit (40 by default). Seats are claimed with an atomic update, so two requests can't overbook the same slot
  - Users can see, edit and cancel only their own reservations. Staff can see all of them, and admins can edit or delete any of them
  - Lists are paginated and can be filtered by date
- **Security hardening:** `helmet`, CORS allowlist, per-route rate limiting, 10 kB JSON body limit, bcrypt (cost 12), timing-safe sign-in
- **One error handler** that turns validation, cast and duplicate-key errors into clean JSON responses

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js |
| Framework | Express 5 |
| Database | MongoDB with Mongoose |
| Auth | jsonwebtoken, bcryptjs, cookie-parser |
| Dates | Luxon |
| Security | helmet, cors, express-rate-limit |
| Logging | morgan |

## Project Structure

```
server/
├── app/
│   ├── config/         # env, auth (JWT secret) and booking settings
│   ├── controllers/    # auth, reservations, users, role assignment
│   ├── middleware/     # authJwt, verifySignUp, error handler
│   ├── models/         # User, Role, Reservation, Slot, RefreshToken
│   ├── routes/         # auth, reservations, user routes
│   ├── services/       # tokens, seat availability, pagination, editing
│   └── utils/          # date/time parsing, async wrapper
├── bin/www             # HTTP server startup
├── seeds/roles.js      # Creates the user / moderator / admin roles
├── server.js           # Express app setup
└── package.json
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer
- [MongoDB](https://www.mongodb.com/try/download/community) running locally or a connection string to a remote instance

### Installation

```bash
git clone https://github.com/Suleiman-001/Amaken.git
cd Amaken/server
npm install
```

### Configuration

Create a `.env` file in `server/`. It is loaded automatically when `NODE_ENV` is not `production`, and it is ignored by git.

```env
DB_URL=mongodb://127.0.0.1:27017/amaken
ALLOWED_ORIGIN=http://localhost:8081
JWT_SECRET=replace-with-a-long-random-string
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DB_URL` | Yes | — | MongoDB connection string |
| `ALLOWED_ORIGIN` | Yes | — | Allowed CORS origins, comma-separated |
| `JWT_SECRET` | Yes | — | Secret used to sign access tokens |
| `PORT` | No | `8080` | HTTP port |
| `NODE_ENV` | No | — | Set to `production` to use secure cookies and `combined` logs |
| `SLOT_CAPACITY` | No | `40` | Maximum guests per 30-minute slot |
| `RESTAURANT_TIMEZONE` | No | `Europe/Rome` | Restaurant time zone |

The server won't start if a required variable is missing.

> **Note:** `server.js` currently connects to the hardcoded URL `mongodb://127.0.0.1:27017/amaken` and ignores `DB_URL`. The seed script does use `DB_URL`.

You can generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Seed the roles

Sign-up needs the `user` role to exist. Run the seed script once:

```bash
node seeds/roles.js
```

It is safe to run again. Roles that already exist are left unchanged.

> **Note:** `npm run seed` points to `seeds/seedRoles.js`, which doesn't exist. Run the file directly for now, or change the script to `node seeds/roles.js`.

### Run the server

```bash
npm start
```

The API is served at `http://localhost:8080`. Check it with `GET /health`.

## API

Protected routes need the access token in the `x-access-token` header.

### Auth — `/api/auth`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/signup` | — | Register. Body: `{ username, email, password }` |
| `POST` | `/signin` | — | Log in. Body: `{ username, password }`. Returns `accessToken` and sets the refresh cookie |
| `POST` | `/refresh` | Refresh cookie | Rotates the refresh cookie and returns a new `accessToken` |
| `POST` | `/logout` | Refresh cookie | Revokes the current session |
| `POST` | `/logout-all` | Access token | Revokes every session for the user |

- Usernames: 3–30 characters, `a-z 0-9 _ . -`, stored in lowercase
- Passwords: at least 8 characters, at most 72 bytes

The client must send requests with credentials (for example `credentials: 'include'` or `withCredentials: true`) so the refresh cookie is sent. The cookie is only sent to `/api/auth/*`.

### Reservations — `/api/reservation`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/reservation` | user | Your reservations (paginated) |
| `POST` | `/reservation` | user | Create a reservation |
| `PUT` | `/reservation/:id` | user | Edit one of your reservations |
| `DELETE` | `/reservation/:id` | user | Cancel one of your reservations |
| `GET` | `/reservation/staff` | moderator, admin | All reservations, including the user who made them |
| `PUT` | `/reservation/admin/:id` | admin | Edit any reservation |
| `DELETE` | `/reservation/admin/:id` | admin | Delete any reservation |

**Create body:**

```json
{
  "name": "Rossi",
  "date": "2026-12-24",
  "time": "19:30",
  "people": 4,
  "phoneNumber": "+39 333 123 4567",
  "email": "rossi@example.com",
  "event": "Birthday"
}
```

- `name`, `date` (`YYYY-MM-DD`), `time` (`HH:mm`, 24-hour, on a `:00` or `:30` mark) and `people` (1–30) are required
- The date must be in the future
- Returns `409` if the slot doesn't have enough seats

**Edit body:** send any of `name`, `phoneNumber`, `email`, `event`. To move a reservation, send `date`, `time` and `people` together. The new slot is booked before the old one is released.

**List query parameters:** `page` (default 1, max 1000), `limit` (default 20, max 100), `from` and `to` (ISO dates). The response looks like this:

```json
{ "data": [], "page": 1, "limit": 20, "total": 0, "totalPages": 0 }
```

### Users — `/api`

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `PUT` | `/users/:id/roles` | admin | Replace a user's roles. Body: `{ "roles": ["moderator"] }` |
| `GET` | `/test/all`, `/test/user`, `/test/mod`, `/test/admin` | varies | Test endpoints for checking roles |

### Other

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns `{ "status": "ok" }` |

### Errors

Every error is returned as JSON:

```json
{ "message": "Validation failed", "errors": { "people": "at least 1 person" } }
```

Status codes: `400` for invalid input, `401` when not authenticated, `403` for the wrong role, `404` when not found, `409` for a conflict or full slot, `429` when rate limited, and `500` for server errors. Details of `500` errors are only written to the server log.

### Rate limits

| Scope | Limit |
| --- | --- |
| `/api/auth/signin` | 10 failed attempts per 15 min |
| `/api/auth/signup` | 5 accounts per hour per IP |
| `/api/*` | 400 requests per 15 min |

## Making an admin

New users always get the `user` role. To create the first admin, set the role directly in MongoDB:

```js
// mongosh
use amaken
const admin = db.roles.findOne({ name: 'admin' })
db.users.updateOne({ username: 'yourname' }, { $set: { roles: [admin._id] } })
```

After that, the admin can assign roles to other users with `PUT /api/users/:id/roles`.

## Roadmap

- [x] Move configuration to environment variables
- [x] Role seeding
- [x] JWT with refresh-token rotation
- [ ] Use `DB_URL` in `server.js` instead of the hardcoded URL
- [ ] Fix the `seed` npm script
- [ ] Add tests
- [ ] Add a license

## Author

[Suleiman-001](https://github.com/Suleiman-001)
