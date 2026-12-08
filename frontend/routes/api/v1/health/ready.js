import { createFileRoute } from "@tanstack/react-router";
import { readinessResponse } from "../../../../../backend/app/health.server.js";
export const Route = createFileRoute("/api/v1/health/ready")({
  server: { handlers: { GET: readinessResponse } },
});
