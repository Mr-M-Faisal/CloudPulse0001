# CloudPulse

CloudPulse is a website and API monitoring app built with TanStack Start, React, and MongoDB. Email and password accounts use Better Auth. Saved monitors belong to the signed-in user.

## Run locally

Install Bun and Node.js 22.18 or newer, then run both installs from the repository root.

```sh
bun install --cwd frontend --frozen-lockfile
bun install --cwd backend --frozen-lockfile
```

Bun applies the included TanStack Start patch so regenerating `frontend/routeTree.gen.js` produces JavaScript only.

Copy `backend/config/.env.example` to `backend/config/.env.local` if it does not already exist. Fill in these values in `backend/config/.env.local`:

| Setting              | Value                                                                           |
| -------------------- | ------------------------------------------------------------------------------- |
| `MONGODB_URI`        | Your MongoDB or Atlas connection string                                         |
| `MONGODB_DATABASE`   | The database name, which defaults to `cloudpulse`                               |
| `BETTER_AUTH_URL`    | The application's origin. Use `http://localhost:3000` for local development.    |
| `BETTER_AUTH_SECRET` | A random secret of at least 32 characters. Generate one with the command below. |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
bun run --cwd backend db:check
bun run --cwd frontend dev
```

Open `http://localhost:3000` and create an account. Accounts and sessions from the former authentication provider require a separate migration. Email and password sign-in works without a mail provider. Email verification and social sign-in require separate provider configuration.

Git ignores local environment files in both `frontend/` and `backend/`. Keep server credentials in `backend/config/.env.local`. The checked-in `backend/config/.env.example` is the setup template. Set the same variables in the server environment when deploying, with the deployed HTTPS origin as `BETTER_AUTH_URL`.

## Health checks

Use these unauthenticated endpoints while the web app is running.

```sh
curl -i http://localhost:3000/api/v1/health/live
curl -i http://localhost:3000/api/v1/health/ready
```

`live` returns HTTP 200 when the web process can serve requests. `ready` returns HTTP 200 after MongoDB answers a ping, or HTTP 503 if MongoDB is unavailable or the check exceeds three seconds.

## Architecture

The React frontend calls TanStack server functions for account and monitor operations. Those server functions verify Better Auth sessions and read or write MongoDB. The separate Node worker reads due monitors from the same database and writes check results, incidents, and queued alerts. The frontend reads those results through the web app.

## Versioned authentication API

| Method and path              | Request                                   | Successful response                                       |
| ---------------------------- | ----------------------------------------- | --------------------------------------------------------- |
| `POST /api/v1/auth/register` | JSON with `name`, `email`, and `password` | `201` with `{ user }` and a session cookie                |
| `POST /api/v1/auth/login`    | JSON with `email` and `password`          | `200` with `{ user }` and a session cookie                |
| `GET /api/v1/auth/me`        | Session cookie                            | `200` with `{ user }`                                     |
| `POST /api/v1/auth/logout`   | Session cookie                            | `200` with `{ success: true }` and session-cookie cleanup |

These endpoints use the same Better Auth accounts and sessions as the dashboard. The API returns the user ID, name, email, verification state, and image URL. The session uses an HttpOnly cookie and receives the Secure flag when `BETTER_AUTH_URL` uses HTTPS.

From the repository root, run `bun run --cwd frontend test backend/test/auth-api.test.js` to check the API contract. With the app running, `curl -i http://localhost:3000/api/v1/auth/me` returns HTTP 401 before sign-in.

## Versioned monitor management API

| Method and path                                      | Result                                                     |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| `GET /api/v1/monitors`                               | Lists the signed-in user's monitors                        |
| `POST /api/v1/monitors`                              | Creates a monitor and returns HTTP 201 with its `Location` |
| `GET /api/v1/monitors/:id`                           | Returns an owned monitor                                   |
| `GET /api/v1/monitors/:id/history?limit=24&offset=0` | Lists an owned monitor's checks, newest first              |
| `PATCH /api/v1/monitors/:id`                         | Updates only the settings supplied                         |
| `DELETE /api/v1/monitors/:id`                        | Removes an owned monitor and returns HTTP 204              |
| `POST /api/v1/monitors/:id/pause`                    | Pauses checks                                              |
| `POST /api/v1/monitors/:id/resume`                   | Resumes checks                                             |

Use the session cookie issued by the versioned authentication API. For writes, supply an `Origin` matching `BETTER_AUTH_URL`, such as `http://localhost:3000` in development. A monitor ID outside the signed-in account returns HTTP 404.

Create requests require `name` and `url`. Optional settings are `intervalMinutes` (1, 5, or 15), `timeoutSeconds` (an integer from 1 to 30), `failureThreshold` (an integer from 2 to 10), and `emailAlerts`. The default timeout is eight seconds, including for existing monitors without a stored value. The time budget starts before DNS resolution and applies through the HTTP response headers.

Monitor history returns `checks` and `nextOffset`. The default page size is 24 and the maximum is 100. A null offset means there are no more results.

Run `bun run --cwd frontend test backend/test/monitors-api.test.js backend/test/check-timeout.test.js` to verify the API contract and timeout behavior.

## Versioned uptime and incident API

| Method and path                           | Result                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/dashboard/summary`           | Rolling 24-hour, 7-day, and 30-day uptime, successful-check response times for the last 24 hours, and recent incidents |
| `GET /api/v1/incidents?limit=20&offset=0` | Paginated incident history for the signed-in account                                                                   |
| `GET /api/v1/incidents/:id`               | Details for an incident owned by the signed-in account                                                                 |

Uptime is the percentage of recorded checks that succeeded in the requested window. A window with no checks returns `null`. Incident responses return `durationMs`, measured from opening to recovery for resolved incidents and from opening to the time of the response for open incidents. Incidents remain in the account's history after monitor deletion, with a `null` monitor name.

Run `bun run --cwd frontend test backend/test/monitor-analytics.test.js backend/test/analytics-api.test.js` to check the calculations and API contract.

## Dashboard charts and monitor details

The dashboard counts online, offline, paused, and pending monitors separately. Its response-time chart shows hourly averages of successful checks across 24 UTC hourly buckets. Its uptime chart shows the share of successful checks for each of seven UTC days. A chart gap means there were no qualifying checks for that period. Expand the **View response time data** or **View uptime history data** control below either chart to read the individual values.

Select a monitor name to open its private `/monitors/:id` page. It shows settings, uptime summaries, charts, and up to 24 recent checks for that monitor.

## Build and test

```sh
bun run --cwd frontend test
bun run --cwd frontend build
bun run --cwd frontend start
```

- `frontend/` holds the React UI, TanStack routes, Vite configuration, and browser tests.
- `backend/` holds the Node.js entry points, API and worker logic grouped by feature, MongoDB access, environment files, and server tests.
- `.github/` holds GitHub Actions, Docker and Compose configuration, and dependency patches.

Each app folder contains its own Bun manifest, lockfile, and install configuration. See the [roadmap](../backend/docs/roadmap.md) for planned features.

## Monitoring and email alerts

Run the web app and worker in separate terminals from the repository root.

```sh
bun run --cwd frontend dev
bun run --cwd backend worker:monitor
```

The worker checks public HTTP and HTTPS addresses on standard ports, with a five-minute default interval. Each monitor confirms an outage after its configured number of consecutive failed checks. New monitors and existing monitors without a threshold use two. A successful check resolves an open incident and resets the failure streak. A redirect response ends the check. Run `bun run --cwd frontend test backend/test/monitor-worker.test.js` to verify the worker behavior with simulated DNS failures, HTTP timeouts, and recovery.

For email alerts, add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` to `backend/config/.env.local` using the values supplied by your email provider. Use port 587 for STARTTLS or 465 for implicit TLS. Restart both processes, verify the account email under **Notifications**, and turn on alerts for each monitor. Use **Allow monitor email alerts** to pause or resume account-wide delivery. Each monitor keeps its individual alert preference.

Use `GET /api/v1/notifications/settings` to read the signed-in account's delivery email, verification state, SMTP availability, and account-wide preference. Use `PATCH /api/v1/notifications/settings` with `{"emailEnabled":false}` or `{"emailEnabled":true}` to update that preference.

Open **Status pages** in the dashboard to publish or revoke a link. Public pages show the selected monitor’s name, status, and uptime. Keep confidential information out of the monitor name.

## Containers

### Run the containers locally

Start Docker Desktop in Linux container mode and configure `backend/config/.env.local` with a MongoDB URI reachable from both containers. Use `bun run --cwd frontend docker:up` to build one image and start the web and worker services. The web service publishes to `localhost:3000` and becomes healthy after the readiness endpoint can reach MongoDB. If port 3000 is in use, set `CLOUDPULSE_PORT` to a free host port and update `BETTER_AUTH_URL` to match the browser URL. Use `bun run --cwd frontend docker:logs` to inspect startup and `bun run --cwd frontend docker:down` to stop both services.

### Continuous integration

GitHub Actions runs the production build, ESLint and Vitest on pushes and pull requests. Use `bun run --cwd frontend format` when you want to apply Prettier formatting. A separate CI job builds the container image, starts web and worker with disposable MongoDB, checks both health endpoints, verifies non-root execution, and runs a one-shot worker cycle. It uses temporary settings and removes the test containers after the run.

The workflow provides build and runtime checks for deployment preparation. AWS deployment requires a selected target, a GitHub environment, and a narrowly scoped role using GitHub OIDC.

### Public status pages

In the dashboard, open **Status pages** and choose **New status page**. Set the page name and a unique lowercase slug, select the services to share, and publish. A draft is visible from the dashboard. A published page is available at /status/your-slug. Editing the slug changes the public URL. Existing individual monitor links remain available.

The public page and API show service names and states, daily uptime for the last seven UTC calendar days, and up to 20 ongoing or recently resolved incidents. Keep service names suitable for a public audience.

| Method           | Path                     | Access                     |
| ---------------- | ------------------------ | -------------------------- |
| GET              | /api/v1/status/:slug     | Public for published pages |
| GET, POST        | /api/v1/status-pages     | Signed-in owner            |
| GET, PUT, DELETE | /api/v1/status-pages/:id | Signed-in owner            |

POST and PUT accept the page name, slug, ordered monitorIds, and published flag. PUT replaces these settings. Published pages require at least one owned monitor, with up to 30 services per page.

### HTTP security and authentication limits

Browser requests use the CloudPulse origin configured in `BETTER_AUTH_URL`. The API rejects cross-origin writes and preflights and sends no CORS allow headers. Anyone with a published status page URL can open it. Private API routes require a session and check resource ownership.

Application responses include security headers for framing, MIME sniffing, referrer policy, and access to the camera, microphone, and location. HTTPS enables HSTS. The Content Security Policy restricts framing, base URLs, form submissions, and embedded objects.

Better Auth stores request counters in MongoDB. Email sign-in allows 10 requests per 60-second window, sign-up allows 5, and verification email requests allow 3. Native and versioned auth paths share the same limits. Blocked requests return HTTP 429 with `Retry-After` in seconds.

Client identity defaults to the Node connection. Behind a single trusted proxy that appends the client address, configure `CLOUDPULSE_TRUSTED_PROXY_CIDRS` with the peer subnets and use the public HTTPS URL as `BETTER_AUTH_URL`. See the [release checklist](../backend/docs/release.md) for preflight commands and launch checks.

The worker checks public HTTP and HTTPS destinations on standard ports. It rejects DNS responses containing private addresses, connects to a checked address, and leaves redirects unfollowed. Raw check records expire after 31 days. The worker indexes scheduled checks and monitoring history. MongoDB also indexes authentication counters and their last request times.

Run `bun run --cwd frontend test` for API, UI, and worker regression tests.

## Real request traffic

Open a monitor’s detail page and create a traffic key under **Service traffic**. Send reports from your application server. Copy the [Node.js reporter](../backend/examples/node-traffic-reporter.mjs) into your monitored app, then set `CLOUDPULSE_TRAFFIC_ENDPOINT` to the full CloudPulse URL shown in the detail page and `CLOUDPULSE_TRAFFIC_KEY` to the new key. In a separate app, the endpoint must include the CloudPulse origin, for example `http://localhost:3000/api/v1/monitors/<monitor-id>/traffic`. Use HTTPS outside localhost.

```js
import { createServer } from "node:http";
import { createTrafficReporter } from "./node-traffic-reporter.mjs";

const reporter = createTrafficReporter({
  endpoint: process.env.CLOUDPULSE_TRAFFIC_ENDPOINT,
  token: process.env.CLOUDPULSE_TRAFFIC_KEY,
});

createServer((request, response) => {
  reporter.track(response);
  // Run your existing application handler here.
  response.end("OK");
}).listen(4000);
```

The reporter counts completed HTTP responses and counts HTTP 5xx as server errors. Attach it once per process and call `track` once per request. Requests to a monitored health endpoint count if you instrument that endpoint. Filter the health route in your handler if you want those requests excluded.

CloudPulse shows the last 60 completed UTC minutes. RPS is requests divided by seconds in reported minutes. Error rate is 5xx responses divided by all reported requests. Missing reports appear as gaps, and a minute reported with zero traffic appears as zero. The existing latency chart continues to show response times from CloudPulse's scheduled checks. The sample reporter keeps pending reports in memory and does not report the current partial minute.

For a different runtime, send a JSON snapshot with `POST /api/v1/monitors/:id/traffic` and an `Authorization: Bearer <traffic-key>` header. Include `reporterId` (a UUID unique to the running process), `minute` (UTC ISO timestamp at the start of the minute), `requests`, and `errors`. Send one final snapshot per reporter per completed minute and reuse the exact snapshot for retries. A changed snapshot for the same minute and reporter returns 409. Receipts expire after 24 hours. A signed-in monitor owner can read metrics with GET and create, replace, or revoke keys with PUT or DELETE on the same path. Keep the key on the reporting server.

### Read hosted Amplify traffic from a local CloudPulse instance

Use the [local Amplify reporter](../backend/examples/amplify-traffic-reporter.mjs) for an existing Amplify Hosting app. It reads CloudWatch `Requests` and `5xxErrors` using one-minute sums from `AWS/AmplifyHosting`, then posts the counts to CloudPulse on loopback. It reports at the Amplify app level. This setup needs no change to the Amplify deployment.

Create a traffic key on the monitor and save these settings in a Git-ignored `backend/config/.env.smartsafar.local` in the CloudPulse checkout. Copy the endpoint shown in **Service traffic**.

```dotenv
AMPLIFY_APP_ID=d1h2a231vh6m10
AWS_REGION=your-amplify-region
AWS_PROFILE=your-read-only-profile
CLOUDPULSE_TRAFFIC_ENDPOINT=http://localhost:3000/api/v1/monitors/your-monitor-id/traffic
CLOUDPULSE_TRAFFIC_KEY=your-created-traffic-key
```

For automatic reporting, use an authenticated AWS CLI profile with `cloudwatch:GetMetricStatistics` access. Keep the local process running with:

```powershell
node --env-file=backend/config/.env.smartsafar.local backend/examples/amplify-traffic-reporter.mjs --watch
```

Omit `--watch` for one read. The reporter waits five minutes before importing a CloudWatch minute to give both data series time to arrive. It imports only minutes with both counts, including an explicit zero for errors. Missing values remain gaps.

For a one-time check without AWS credentials on this computer, export the same two metrics from CloudWatch with a one-minute period, Sum statistic, and UTC timestamps. Put the three columns in a CSV with the header `timestamp,Requests,5xxErrors` and ISO UTC timestamps, then run:

```powershell
node --env-file=backend/config/.env.smartsafar.local backend/examples/amplify-traffic-reporter.mjs --csv "path-to-export.csv"
```

The importer uses minutes within CloudPulse’s last-hour window. Re-importing the same data for the same app and CloudPulse monitor does not add the requests twice.

[AWS Amplify Hosting metrics](https://docs.aws.amazon.com/amplify/hosting/userguide/monitoring-with-cloudwatch.html)
