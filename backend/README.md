# CloudPulse

CloudPulse is a cloud-based website and API uptime monitoring platform. It is one Git repository with two application folders: a Next.js frontend and an Express backend. The monitoring worker lives inside the backend codebase and runs as a separate process.

## Structure

```text
CloudPulse/
├── frontend/                 Next.js user interface
├── backend/
│   └── src/
│       ├── controllers/      HTTP request handlers
│       ├── middleware/       authentication and error handling
│       ├── models/           MongoDB models
│       ├── routes/           versioned REST endpoints
│       ├── services/         reusable business logic
│       └── worker/           independent monitoring process
├── .env.example              safe shared configuration example
├── .gitignore
├── package.json
└── package-lock.json
```

The frontend calls the backend through `/api/v1`. The backend owns validation, authentication, authorization, database access, and business rules. The worker will later claim due monitor checks, persist results, and invoke incident and notification services; it does not accept HTTP traffic or share an API-server process.

## Local development

1. Copy `frontend/.env.example` to `frontend/.env` and `backend/.env.example` to `backend/.env`.
2. In `backend/.env`, add your own MongoDB Atlas `MONGODB_URI` and a random `JWT_SECRET` of at least 32 characters. Never commit this file.
3. Run `npm install` from the repository root.
4. Run `npm run dev`. The backend uses TypeScript's compiler watch mode and Node's native file watcher.

The frontend is available at `http://localhost:3000` and the API health endpoint at `http://localhost:4000/api/v1/health`. The worker runs without an HTTP port and logs its startup.

## Commands

- `npm run dev` — run frontend and backend together.
- `npm run dev:frontend` — run only the frontend.
- `npm run dev:backend` — run only the API.
- `npm run dev:worker` — run only the independent worker. Do not also run another worker command; future scheduled jobs must have a single active worker process.
- `npm run build` — create frontend and backend production builds, including the worker artifact.
- `npm run start` — run the built frontend and API.
- `npm run start:worker` — run the built worker.
- `npm run lint` and `npm test` — validate the repository.

## Authentication

The API provides `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, and `GET /api/v1/auth/me`. Passwords are bcrypt-hashed and successful sessions use an HttpOnly, `SameSite=Lax` JWT cookie. `COOKIE_SECURE` must be `true` in an HTTPS production deployment.

## Monitor management

Authenticated users can create, list, view, edit, pause, resume, and delete only their own monitors. Available endpoints are `POST`/`GET /api/v1/monitors`, `GET`/`PATCH`/`DELETE /api/v1/monitors/:id`, and `POST /api/v1/monitors/:id/pause` or `/resume`. URLs must use HTTP or HTTPS and cannot embed credentials. Monitors begin in `PENDING` status; the worker does not make any requests until Phase 4.

## Monitoring worker

Run the worker separately with `npm run dev:worker` or `npm run start:worker`. It atomically leases due, unpaused monitors so a second worker cannot process the same check while that lease is active. Each check records a status code or failure, response time, and timestamp in MongoDB.

For outbound-request safety, the worker blocks localhost, private/link-local, multicast, and other reserved network ranges; validates DNS answers before connection; uses that validated address for the connection; and revalidates every redirect destination. The worker also requires `MONITOR_FAILURE_THRESHOLD` consecutive failures (default `3`) before a previously healthy monitor becomes `DOWN`. It does not yet create incidents or send alerts.

Before starting the worker, confirm your local `backend/.env` contains `MONGODB_URI`. Starting it will process any due monitors in your own database and send requests to their configured public targets.

## Uptime and incidents

`GET /api/v1/monitors/:id/history` returns the latest 500 checks plus 24-hour, 7-day, and 30-day summaries. Uptime is calculated as successful checks divided by all completed checks in that period; periods with no checks return `null` uptime rather than a misleading 100%.

When the worker reaches the configured failure threshold, it creates one ongoing incident. Later failed checks increment that incident instead of creating duplicates. The first successful recovery resolves it and stores its duration. `GET /api/v1/incidents` and `GET /api/v1/incidents/:id` return incidents belonging only to the authenticated user.

## Dashboard

`GET /api/v1/dashboard/summary` provides account-wide monitor counts, 24-hour uptime, average response time, and recent incidents for the signed-in user. The frontend dashboard uses this API alongside monitor history to render responsive status cards, tables, and response-time charts.

## Notifications

`GET` and `PATCH /api/v1/notifications/settings` control each user’s email, downtime, and recovery preferences. Alert preferences are disabled by default. Each incident/event pair has a unique delivery record, so confirmed downtime and recovery each produce at most one delivery attempt.

The default `NOTIFICATION_PROVIDER=console` logs a safe delivery preview and sends no email. To use Amazon SES later, set `NOTIFICATION_PROVIDER=ses`, `SES_REGION`, and `SES_FROM_EMAIL` in the ignored `backend/.env`, verify the sender in SES, and obtain explicit deployment approval first. No AWS resource is created by this project setup.

## GitHub security

Safe to commit: source code, `package-lock.json`, and `.env.example` files containing placeholders only.

Never commit: real `.env` files, Atlas connection strings, JWT secrets, AWS credentials, private keys, certificates, API keys, logs, dependencies, or build output. The root `.gitignore` excludes these files, including nested service directories. Before every push, run:

```powershell
git status
git diff --cached
npm run lint
npm test
```

If a secret is ever pushed, rotate or revoke it immediately. Removing it in a later commit does not make the earlier exposure safe.
