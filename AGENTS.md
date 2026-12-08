# CloudPulse

CloudPulse is a single TanStack Start app with a Node.js runtime. The browser UI and routes live in `frontend/`. Server logic, authentication, and MongoDB access live in `backend/`.

Use Better Auth to verify sessions before private operations and scope database queries to the authenticated user. Keep MongoDB credentials and authentication secrets in the server environment or the ignored `backend/config/.env.local` file. Never expose them through Vite-prefixed variables.

Run `bun run test` and `bun run build` when changing app behavior or build configuration.
