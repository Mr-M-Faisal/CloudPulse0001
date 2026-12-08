import { createFileRoute } from "@tanstack/react-router";
import { statusPagesResponse } from "../../../../backend/status-pages/status-pages-api.server.js";
export const Route = createFileRoute("/api/v1/status-pages")({
  server: {
    handlers: {
      GET: ({ request }) => statusPagesResponse(request, "list"),
      POST: ({ request }) => statusPagesResponse(request, "create"),
    },
  },
});
