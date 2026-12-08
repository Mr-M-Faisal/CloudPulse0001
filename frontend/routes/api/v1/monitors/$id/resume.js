import { createFileRoute } from "@tanstack/react-router";
import { monitorApiResponse } from "../../../../../../backend/monitoring/monitors-api.server.js";
export const Route = createFileRoute("/api/v1/monitors/$id/resume")({
  server: {
    handlers: {
      POST: ({ request, params }) => monitorApiResponse(request, "resume", params.id),
    },
  },
});
