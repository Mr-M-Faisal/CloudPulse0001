import { createFileRoute } from "@tanstack/react-router";
import { getRequestIP } from "@tanstack/react-start/server";
import { versionedAuthResponse } from "../../../../../backend/auth/auth-api.server.js";
export const Route = createFileRoute("/api/v1/auth/logout")({
  server: {
    handlers: { POST: ({ request }) => versionedAuthResponse(request, "logout", getRequestIP()) },
  },
});
