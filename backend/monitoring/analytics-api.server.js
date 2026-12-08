import { z } from "zod";
import { getOwnedIncident, listOwnedIncidents } from "./incidents.server.js";
import { getMonitorOverview } from "./monitor-analytics.server.js";
import { requireMonitorUser } from "./monitors.server.js";
const headers = { "Cache-Control": "no-store" };
const pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce
    .number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER - 100)
    .default(0),
});
export async function analyticsApiResponse(request, operation, rawId) {
  try {
    const { id: ownerId } = await requireMonitorUser(request.headers);
    switch (operation) {
      case "overview":
        return Response.json(await getMonitorOverview(ownerId), { headers });
      case "incident":
        return Response.json(
          { incident: await getOwnedIncident(ownerId, z.uuid().parse(rawId)) },
          { headers },
        );
      case "incidents": {
        const params = new URL(request.url).searchParams;
        const { limit, offset } = pagination.parse({
          limit: params.get("limit") ?? undefined,
          offset: params.get("offset") ?? undefined,
        });
        return Response.json(await listOwnedIncidents(ownerId, limit, offset), { headers });
      }
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ message: "Invalid analytics request." }, { status: 400, headers });
    }
    if (error instanceof Response) {
      const message =
        error.status >= 500 ? "Monitoring analytics are unavailable." : await error.text();
      return Response.json({ message }, { status: error.status, headers });
    }
    console.error(
      "Versioned monitoring analytics failed.",
      error instanceof Error ? error.name : "Error",
    );
    return Response.json(
      { message: "Monitoring analytics are unavailable." },
      { status: 500, headers },
    );
  }
}
