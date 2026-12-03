import { createFileRoute } from "@tanstack/react-router";

import { CloudPulseDashboard } from "../../frontend/dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CloudPulse — Website and API Monitoring" },
      {
        name: "description",
        content: "Keep website and API availability, incidents, and response times in one clear workspace.",
      },
      { property: "og:title", content: "CloudPulse — Website and API Monitoring" },
      {
        property: "og:description",
        content: "Keep website and API availability, incidents, and response times in one clear workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CloudPulseDashboard,
});
