import { z } from "zod";
import { requireSameOrigin } from "../lib/api-request.js";
import { requireMonitorUser } from "../monitoring/monitors.server.js";
import { readTraffic, recordTraffic, setTrafficKey } from "./traffic.server.js";
const headers = { "Cache-Control": "private, no-store" };
const maxReportBytes = 2_048;
async function readReport(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Response("Send a valid JSON report.", { status: 400 });
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxReportBytes) {
        void reader.cancel().catch(() => {});
        throw new Response("Traffic report is too large.", { status: 413 });
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response("Send a valid JSON report.", { status: 400 });
  } finally {
    reader.releaseLock();
  }
}
export async function trafficResponse(request, rawId) {
  try {
    const id = z.uuid().parse(rawId);
    if (request.method === "POST") {
      const key = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
        request.headers.get("authorization") ?? "",
      )?.[1];
      if (!key) throw new Response("Invalid traffic credentials.", { status: 401 });
      await recordTraffic(id, key, () => readReport(request));
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "GET") requireSameOrigin(request);
    const { id: ownerId } = await requireMonitorUser(request.headers);
    if (request.method === "GET") return Response.json(await readTraffic(ownerId, id), { headers });
    if (request.method === "PUT") {
      return Response.json({ key: await setTrafficKey(ownerId, id, true) }, { headers });
    }
    await setTrafficKey(ownerId, id, false);
    return new Response(null, { status: 204, headers });
  } catch (error) {
    if (error instanceof z.ZodError)
      return Response.json({ message: "Invalid traffic request." }, { status: 400, headers });
    if (error instanceof Response && error.status < 500) {
      return Response.json({ message: await error.text() }, { status: error.status, headers });
    }
    console.error("Traffic request failed.", error instanceof Error ? error.name : "Error");
    return Response.json(
      { message: "Traffic metrics are unavailable." },
      {
        status: error instanceof Response ? error.status : 500,
        headers,
      },
    );
  }
}
