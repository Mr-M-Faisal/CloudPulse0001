# Backend

This folder holds shared data rules and, in later steps, server-side application logic. It is part of the same TanStack Start app and uses its supported managed backend; it is not a separate Express or Node.js server.

Route entry points stay in `src/routes/`. Server code added here must be safe for the app's edge runtime and must authenticate private operations.