# CloudPulse Roadmap

This checklist maps the original phases to the current implementation. CloudPulse uses one TanStack Start app, a separate Node.js worker process written in JavaScript, MongoDB, Better Auth, and one Bun package. The original Next.js, Express, Mongoose, and npm-workspace requirements would need an architecture change.

| Phase | State | Work remaining against the original plan |
| --- | --- | --- |
| 0. Planning and architecture | Complete for the current architecture | Keep the stack and repository differences recorded. |
| 1. Initial setup | Complete for the current architecture | The local app and worker run from one package. Liveness and MongoDB readiness endpoints are available. |
| 2. Database and authentication | Complete for the current architecture | Registration, login, logout, and current-user lookup are available under /api/v1/auth. Better Auth handles password hashing and cookie sessions. |
| 3. Monitor management | Complete for the current architecture | Versioned CRUD, pause and resume, per-monitor timeouts, and paginated private check history are available. |
| 4. Monitoring worker | Complete for the current architecture | Per-monitor outage confirmation and worker tests cover DNS errors, timeouts, and recovery. |
| 5. Uptime and incidents | Complete for the current architecture | Rolling uptime summaries, incident durations, and the versioned summary and incident endpoints are available. |
| 6. Dashboard and analytics | Complete for the current architecture | Status totals, UTC response-time and uptime charts, and private monitor detail pages are available. |
| 7. Alerts | Complete for local use | Email verification, per-monitor opt-in, account-wide preferences, and outage and recovery delivery passed against a local TLS SMTP server. Live provider delivery requires configured SMTP settings and a separate inbox check. |
| 8. Public status pages | Complete | Custom public URLs publish selected service states, seven days of daily uptime, and recent incidents. Owners can manage drafts and published pages in the dashboard or versioned API. |
| 9. Security and testing | Complete | Verified MongoDB-backed auth rate limits, same-origin API behavior, security headers, and API, UI, and worker regressions. Opt-in trusted client attribution is implemented and must be checked against the production topology. |
| 10. Docker and CI | CI implemented | Local lint, tests, the production build, and Compose validation passed. The container smoke test and hosted CI run remain unverified. Deployment workflow work is deferred. |
| 11. AWS launch | Prepared locally | The [release checklist](release.md) and preflight are ready. Await release approval and verify the hosted CI, production services, and launch checks. |

Complete and verify one phase at a time. Get approval at the phase boundary before starting the next phase. AWS deployment or paid resources require separate approval.
