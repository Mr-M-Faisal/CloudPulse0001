# CloudPulse

Website and API monitoring project using Next.js, Express, TypeScript, MongoDB, and an independent backend worker.

## Local setup

Use Node.js 22 or newer. Run `npm ci` in this folder. Copy each application's `.env.example` into its own `.env` without overwriting an existing configuration. Configure MongoDB and a strong JWT secret only in `backend/.env`.

Run `npm run dev` for the frontend and API. Run `npm run dev:worker` separately to process configured monitors. Validate using `npm run lint`, `npm test`, and `npm run build`.

The frontend uses port 3000 and the backend uses port 4000. The API prefix is `/api/v1`. Frontend configuration prefixed with `NEXT_PUBLIC_` is public and must never contain secrets.

## Publication and deployment status

Publish this whole folder as one repository, including frontend, backend, package files and example configuration. Git ignores local secrets, dependencies, caches, and logs. Review `git add --dry-run .` before staging.

Production readiness remains pending. Authentication rate limiting and CSRF defenses need review. Worker deadlines, IPv6 SSRF coverage, lease fencing and incident concurrency need hardening. Live Atlas integration and SES delivery remain unverified. Notification delivery currently makes at most one attempt per incident/event, with failed deliveries requiring intervention. Frontend authentication forms and comprehensive browser tests remain outstanding.

Use console notification mode during development. Set deployment secrets through the hosting platform. Complete security and integration validation before enabling public production traffic or real SES delivery.

## Verification on December 7, 2026

Both TypeScript checks and all 27 backend tests passed. A pattern scan of commit-eligible source and configuration found no credential matches. This scan cannot guarantee the absence of every possible secret.

The production dependency audit reports a high-severity Zod advisory, GHSA-mrhx-c7xc-m3w5, with no available fix reported by npm for the installed dependency range. Resolve or assess this advisory before production deployment. Keep request-body size limits enforced.

## Publish to GitHub

Create an empty repository, then run these commands from this folder after reviewing the staged changes.

```sh
git add .
git diff --cached --stat
git diff --cached
git commit -m "Initial CloudPulse application"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/CloudPulse.git
git push -u origin main
```
