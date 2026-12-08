import { z } from "zod";
import { requireMonitorUser } from "../monitoring/monitors.server.js";
import { publicStatusSlug, statusPageInput } from "./status-page-schema.js";
import {
  deleteStatusPage,
  getStatusPage,
  listStatusPages,
  readPublicStatus,
  saveStatusPage,
} from "./status-pages.server.js";
const headers = { "Cache-Control": "no-store" };
export async function publicStatusResponse(rawSlug) {
  const slug = publicStatusSlug.safeParse(rawSlug);
  try {
    const page = slug.success ? await readPublicStatus(slug.data) : null;
    return page
      ? Response.json({ page }, { headers })
      : Response.json({ message: "Status page not found." }, { status: 404, headers });
  } catch (error) {
    return statusPageError(error);
  }
}
export async function statusPagesResponse(request, operation, rawId) {
  try {
    if (request.method !== "GET") {
      const appUrl = process.env["BETTER_AUTH_URL"];
      if (!appUrl) throw new Response("Authentication is unavailable.", { status: 503 });
      if (request.headers.get("origin") !== new URL(appUrl).origin) {
        throw new Response("A same-origin request is required.", { status: 403 });
      }
    }
    const { id: ownerId } = await requireMonitorUser(request.headers);
    if (operation === "list")
      return Response.json({ pages: await listStatusPages(ownerId) }, { headers });
    const id = operation === "create" ? undefined : z.uuid().parse(rawId);
    if (operation === "get" && id)
      return Response.json({ page: await getStatusPage(ownerId, id) }, { headers });
    if (operation === "delete" && id) {
      await deleteStatusPage(ownerId, id);
      return new Response(null, { status: 204, headers });
    }
    const input = await request.json().catch(() => {
      throw new Response("Send a valid JSON body.", { status: 400 });
    });
    const settings = statusPageInput.parse(input);
    const page = await saveStatusPage(ownerId, settings, id);
    return operation === "create"
      ? Response.json(
          { page },
          { status: 201, headers: { ...headers, Location: "/api/v1/status-pages/" + page.id } },
        )
      : Response.json({ page }, { headers });
  } catch (error) {
    return statusPageError(error);
  }
}
async function statusPageError(error) {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map(({ path, message }) => ({
      field: path.join(".") || "request",
      message,
    }));
    return Response.json(
      { message: "Invalid status page settings.", issues },
      { status: 400, headers },
    );
  }
  if (error instanceof Response && error.status < 500) {
    return Response.json({ message: await error.text() }, { status: error.status, headers });
  }
  console.error("Status page request failed.", error instanceof Error ? error.name : "Error");
  return Response.json(
    { message: "Status pages are unavailable." },
    {
      status: error instanceof Response ? error.status : 500,
      headers,
    },
  );
}
