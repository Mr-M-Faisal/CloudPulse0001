import { createFileRoute } from "@tanstack/react-router";
import { trafficResponse } from "../../../../../../backend/traffic/traffic-api.server.js";
export const Route = createFileRoute("/api/v1/monitors/$id/traffic")({
  server: {
    handlers: {
      GET: ({ request, params }) => trafficResponse(request, params.id),
      POST: ({ request, params }) => trafficResponse(request, params.id),
      PUT: ({ request, params }) => trafficResponse(request, params.id),
      DELETE: ({ request, params }) => trafficResponse(request, params.id),
    },
  },
});
