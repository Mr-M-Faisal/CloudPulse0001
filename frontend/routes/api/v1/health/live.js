import { createFileRoute } from "@tanstack/react-router";
import { livenessResponse } from "../../../../../backend/app/health.server.js";
export const Route = createFileRoute("/api/v1/health/live")({
  server: { handlers: { GET: livenessResponse } },
});
