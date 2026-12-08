import { createFileRoute } from "@tanstack/react-router";
import { monitorApiResponse } from "../../../../backend/monitoring/monitors-api.server.js";
export const Route = createFileRoute("/api/v1/monitors")({
  server: {
    handlers: {
      GET: ({ request }) => monitorApiResponse(request, "list"),
      POST: ({ request }) => monitorApiResponse(request, "create"),
    },
  },
});
