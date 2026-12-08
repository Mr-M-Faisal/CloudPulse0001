# CloudPulse backend

This folder contains server logic, authentication, and MongoDB access for the TanStack Start app and Node.js worker.

Use Better Auth to verify sessions before private operations and scope database queries to the authenticated user. Keep MongoDB credentials and authentication secrets in the server environment or the ignored `backend/config/.env.local` file. Never expose them through Vite-prefixed variables.

From the repository root, run `bun run --cwd frontend test` and `bun run --cwd frontend build` when changing app behavior or build configuration.
