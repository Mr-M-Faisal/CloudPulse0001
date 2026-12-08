import { z } from "zod";
import { readJson, requireSameOrigin } from "../lib/api-request.js";
import { readMonitorHistory } from "./monitor-history.server.js";
import { monitorInputSchema, monitorPatchSchema } from "./monitor-schema.js";
import {
  createOwnedMonitor,
  deleteOwnedMonitor,
  getOwnedMonitor,
  listOwnedMonitors,
  pauseOwnedMonitor,
  requireMonitorUser,
  updateOwnedMonitor,
} from "./monitors.server.js";
const noStore = { "Cache-Control": "no-store" };
const pagination = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(24),
  offset: z.coerce
    .number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER - 100)
    .default(0),
});
export async function monitorApiResponse(request, operation, rawId) {
  try {
    if (request.method !== "GET") requireSameOrigin(request);
    const user = await requireMonitorUser(request.headers);
    if (operation === "list") {
      return Response.json({ monitors: await listOwnedMonitors(user.id) }, { headers: noStore });
    }
    if (operation === "create") {
      const settings = monitorInputSchema.parse(await readJson(request));
      const monitor = await createOwnedMonitor(user, settings);
      return Response.json(
        { monitor },
        {
          status: 201,
          headers: { ...noStore, Location: "/api/v1/monitors/" + monitor.id },
        },
      );
    }
    const id = z.uuid().parse(rawId);
    if (operation === "history") {
      const params = new URL(request.url).searchParams;
      const { limit, offset } = pagination.parse({
        limit: params.get("limit") ?? undefined,
        offset: params.get("offset") ?? undefined,
      });
      await getOwnedMonitor(user.id, id);
      return Response.json(await readMonitorHistory(user.id, id, limit, offset), {
        headers: noStore,
      });
    }
    if (operation === "delete") {
      if (!(await deleteOwnedMonitor(user.id, id)))
        throw new Response("Monitor not found.", { status: 404 });
      return new Response(null, { status: 204, headers: noStore });
    }
    const monitor =
      operation === "get"
        ? await getOwnedMonitor(user.id, id)
        : operation === "update"
          ? await updateOwnedMonitor(user, id, monitorPatchSchema.parse(await readJson(request)))
          : await pauseOwnedMonitor(user.id, id, operation === "pause");
    return Response.json({ monitor }, { headers: noStore });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map(({ path, message }) => ({
        field: path.join(".") || "request",
        message,
      }));
      return Response.json(
        { message: "Invalid monitor request.", issues },
        { status: 400, headers: noStore },
      );
    }
    if (error instanceof Response) {
      const message =
        error.status >= 500 ? "Monitor management is unavailable." : await error.text();
      return Response.json({ message }, { status: error.status, headers: noStore });
    }
    console.error(
      "Versioned monitor management failed.",
      error instanceof Error ? error.name : "Error",
    );
    return Response.json(
      { message: "Monitor management is unavailable." },
      { status: 500, headers: noStore },
    );
  }
}
