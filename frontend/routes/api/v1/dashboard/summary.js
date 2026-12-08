import { createFileRoute } from "@tanstack/react-router";
import { analyticsApiResponse } from "../../../../../backend/monitoring/analytics-api.server.js";
export const Route = createFileRoute("/api/v1/dashboard/summary")({
  server: { handlers: { GET: ({ request }) => analyticsApiResponse(request, "overview") } },
});
