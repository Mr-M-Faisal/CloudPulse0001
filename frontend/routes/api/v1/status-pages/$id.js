import { createFileRoute } from "@tanstack/react-router";
import { statusPagesResponse } from "../../../../../backend/status-pages/status-pages-api.server.js";
export const Route = createFileRoute("/api/v1/status-pages/$id")({
  server: {
    handlers: {
      GET: ({ request, params }) => statusPagesResponse(request, "get", params.id),
      PUT: ({ request, params }) => statusPagesResponse(request, "update", params.id),
      DELETE: ({ request, params }) => statusPagesResponse(request, "delete", params.id),
    },
  },
});
