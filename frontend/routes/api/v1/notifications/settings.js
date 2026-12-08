import { createFileRoute } from "@tanstack/react-router";
import { notificationSettingsResponse } from "../../../../../backend/notifications/notification-settings-api.server.js";
export const Route = createFileRoute("/api/v1/notifications/settings")({
  server: {
    handlers: {
      GET: ({ request }) => notificationSettingsResponse(request),
      PATCH: ({ request }) => notificationSettingsResponse(request),
    },
  },
});
