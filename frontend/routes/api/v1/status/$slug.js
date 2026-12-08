import { createFileRoute } from "@tanstack/react-router";
import { publicStatusResponse } from "../../../../../backend/status-pages/status-pages-api.server.js";
export const Route = createFileRoute("/api/v1/status/$slug")({
  server: { handlers: { GET: ({ params }) => publicStatusResponse(params.slug) } },
});
