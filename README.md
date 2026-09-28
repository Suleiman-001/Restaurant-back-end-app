# Amaken

A Node.js / Express web application for managing reservations, with user authentication and role-based access, backed by MongoDB.

> **Status:** Work in progress. Some features (Passport session auth, automatic role seeding) are scaffolded but not yet enabled.

## Features

- Reservations API (mounted under `/api`)
- User registration and login (bcrypt password hashing, JWT tokens)
- Role-based access with three roles: `user`, `moderator`, `admin`
- Server-rendered pages using EJS with `ejs-mate` layouts
- Cookie-based sessions via `express-session`
- CORS configured for a separate frontend on `http://localhost:8081`

## Tech Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js |
| Framework | Express 5 |
| Database | MongoDB with Mongoose |
| Templating | EJS + ejs-mate |
| Auth | bcryptjs, jsonwebtoken (Passport / passport-local-mongoose installed, currently disabled) |
| Sessions | express-session, cookie-parser |
| Logging | morgan |

## Project Structure

```
Amaken/
├── app/
│   ├── models/         # Mongoose models (including Role)
│   └── routes/         # auth, user, and reservations routes
├── bin/                # Server startup script (bin/www)
├── public/             # Static assets (CSS, JS, images)
├── views/              # EJS templates (home, error, ...)
├── server.js           # Application entry point
└── package.json
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- [MongoDB](https://www.mongodb.com/try/download/community) running locally on the default port (27017)

### Installation

```bash
git clone https://github.com/Suleiman-001/Amaken.git
cd Amaken
npm install
```

### Configuration

The app currently uses these hardcoded values in `server.js`:

| Setting | Value |
| --- | --- |
| MongoDB URL | `mongodb://127.0.0.1:27017/amaken` |
| Server port | `8080` |
| Allowed CORS origin | `http://localhost:8081` |
| Session secret | `thisShouldBeASecrete` (change this) |

Before deploying, move these into environment variables (for example with `dotenv`) and replace the session secret with a long random string.

### Running the App

Make sure MongoDB is running, then:

```bash
node server.js
```

The app will be available at [http://localhost:8080](http://localhost:8080).

## Routes

| Route | Description |
| --- | --- |
| `GET /` | Home page |
| `/api/...` | Reservations endpoints |
| Auth routes | Registration and login (`app/routes/auth.routes.js`) |
| User routes | Role-protected user content (`app/routes/user.routes.js`) |

TODO: Document the exact endpoints, request bodies, and responses.

## Roadmap

- [ ] Enable role seeding (`user`, `moderator`, `admin`) on first run
- [ ] Decide between JWT and Passport session authentication
- [ ] Move configuration to environment variables
- [ ] Add tests
- [ ] Add a license

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push the branch: `git push origin feature/your-feature`
5. Open a pull request

## Author

[Suleiman-001](https://github.com/Suleiman-001)
