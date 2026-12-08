import { createFileRoute } from "@tanstack/react-router";
import { monitorApiResponse } from "../../../../../backend/monitoring/monitors-api.server.js";
export const Route = createFileRoute("/api/v1/monitors/$id")({
  server: {
    handlers: {
      GET: ({ request, params }) => monitorApiResponse(request, "get", params.id),
      PATCH: ({ request, params }) => monitorApiResponse(request, "update", params.id),
      DELETE: ({ request, params }) => monitorApiResponse(request, "delete", params.id),
    },
  },
});
