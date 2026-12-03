# CloudPulse — Phase 0 Architecture

**Status:** Phase 0 planning complete. No CloudPulse feature code or cloud resources have been created.

## Current-state review

- The existing repository root is the single project root. Top-level `frontend/` and `backend/` folders now separate browser-facing views from shared/server-side logic; TanStack route entry points and hosting configuration stay under `src/` and the repository root.
- The repository is a Lovable TanStack Start starter. Its frontend uses React and TypeScript, with Tailwind CSS and a component library already present.
- Its Vite/Nitro configuration targets a Cloudflare-compatible edge runtime. This is not a standard Node.js server runtime.
- Recharts and Zod are already installed, so the planned charts and data validation do not currently require additional packages.
- The package setup has a `bun.lock` and does not have the requested npm workspaces or a `package-lock.json`.
- The current source contains the starter home-page placeholder. It does not contain CloudPulse monitors, authentication, a database connection, a REST API, or a monitoring worker.
- Lovable Cloud is connected. CloudPulse database tables, authentication screens, and live monitoring functions are not yet implemented.

## Compatibility finding

The supplied blueprint specifies Next.js, Express, a Node.js worker, MongoDB Atlas, and AWS. The current Lovable project is fixed to TanStack Start and an edge runtime. Next.js and a conventional Express/Node worker cannot simply replace that runtime inside this repository. Reproducing the requested stack exactly would require moving the work to an environment that supports those services; this project cannot provide that setup as-is.

## Recommended architecture for this repository

This is the compatible in-project direction selected by the user:

1. **One repository:** Keep the existing repository root as the single CloudPulse project. Do not create a duplicate nested `CloudPulse/` folder or separate repositories.
2. **Separate code areas:** Use top-level `frontend/` for browser-facing views and `backend/` for shared schemas and edge-compatible server logic. Keep TanStack route entry points in `src/routes/`; these folders are not independently deployed applications.
3. **Web app:** Continue with the existing TanStack Start, React, TypeScript, and Tailwind foundation. Use the existing Recharts and Zod packages when dashboard charts and validation are reached.
4. **Application requests:** Keep in-app server logic within TanStack Start. If the agreed product still needs a versioned REST API, preserve the `/api/v1` prefix with supported server routes and authenticate every private operation.
5. **Authentication and persistent data:** Lovable Cloud is connected for authentication and persistent data. User-authorized profile data will be limited to display name and user-specific preferences; use owner-scoped access policies.
6. **Scheduled checks:** The monitoring scheduler/worker is not present. Its runtime and scheduling provider must be selected and checked for compatibility during implementation; do not add a Node-only worker to this edge app by assumption.
7. **Notifications and hosting:** Email delivery and production hosting remain unselected. Do not configure Amazon SES, deploy to AWS, or create paid resources without explicit approval.

## Responsibilities and communication

| Part | Responsibility | Communication |
| --- | --- | --- |
| Web app | Monitor management, dashboard, charts, incidents, and public status views | Browser requests go through the TanStack app and its server-side handlers |
| App data/auth service | User identities and persistent monitor, check, incident, and preference data, if enabled in a later phase | TanStack server-side handlers; ownership and access rules are enforced server-side |
| Scheduled checker | Find due monitors, make safe HTTP(S) checks, record results, and transition incidents | Provider and its narrow, authenticated access to app data are a Phase 4 decision |
| Email provider | Send one down alert and one recovery notice per applicable incident transition | Added only after notification settings, deduplication, and provider approval are defined |

The user-facing API inventory in the brief can remain a starting contract: authentication, monitor CRUD/pause/resume, history, dashboard summary, incidents, notification settings, and public status. It should be reviewed against the chosen platform before those endpoints are implemented.

## Security decisions to carry into later phases

- Scope each monitor to its owner; never rely on a client-supplied owner ID.
- Validate URLs and resolve/check destination addresses before requests. Block loopback, private, link-local, and other reserved destinations, and revalidate every redirect to reduce SSRF risk.
- Require a configurable confirmation strategy rather than declaring downtime from one failed check.
- Keep public status responses limited to explicitly published service status and history; do not expose account data or internal check details.
- Keep credentials out of source control and use the platform's secret management.

## Phase 0 outcome and next step

The starter provides the app foundation, and the user selected the Lovable-compatible architecture and asked to proceed through all phases. The frontend/backend folders and dashboard preview are being built first; authentication and persistence follow after the profile model and Cloud setup are applied.

## Files changed in Phase 0

- `docs/architecture.md` — current state, compatibility finding, and recommended architecture.
- `roadmap.md` — phase status and approval gate.
- `AGENTS.md` — project-level architecture rule.