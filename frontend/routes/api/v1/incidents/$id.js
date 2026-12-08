import { createFileRoute } from "@tanstack/react-router";
import { analyticsApiResponse } from "../../../../../backend/monitoring/analytics-api.server.js";
export const Route = createFileRoute("/api/v1/incidents/$id")({
  server: {
    handlers: {
      GET: ({ request, params }) => analyticsApiResponse(request, "incident", params.id),
    },
  },
});
