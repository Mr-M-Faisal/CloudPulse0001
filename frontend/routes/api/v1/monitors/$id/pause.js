import { createFileRoute } from "@tanstack/react-router";
import { monitorApiResponse } from "../../../../../../backend/monitoring/monitors-api.server.js";
export const Route = createFileRoute("/api/v1/monitors/$id/pause")({
  server: {
    handlers: {
      POST: ({ request, params }) => monitorApiResponse(request, "pause", params.id),
    },
  },
});
