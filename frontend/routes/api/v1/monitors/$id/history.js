import { createFileRoute } from "@tanstack/react-router";
import { monitorApiResponse } from "../../../../../../backend/monitoring/monitors-api.server.js";
export const Route = createFileRoute("/api/v1/monitors/$id/history")({
  server: {
    handlers: { GET: ({ request, params }) => monitorApiResponse(request, "history", params.id) },
  },
});
