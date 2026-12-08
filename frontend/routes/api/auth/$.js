import { createFileRoute } from "@tanstack/react-router";
import { getRequestIP } from "@tanstack/react-start/server";
import { handleAuthHttp } from "../../../../backend/auth/auth.server.js";
export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleAuthHttp(request, getRequestIP()),
      POST: ({ request }) => handleAuthHttp(request, getRequestIP()),
    },
  },
});
