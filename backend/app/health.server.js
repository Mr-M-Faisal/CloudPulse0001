import { getMongoDatabase } from "../db/mongodb.server.js";
const noStore = { "Cache-Control": "no-store" };
const readinessTimeoutMs = 3_000;
export function livenessResponse() {
  return Response.json({ status: "alive" }, { headers: noStore });
}
async function checkMongo(signal) {
  const database = await getMongoDatabase();
  signal.throwIfAborted();
  await database.command({ ping: 1 }, { signal });
}
export async function readinessResponse() {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Readiness deadline exceeded"));
    }, readinessTimeoutMs);
  });
  try {
    await Promise.race([checkMongo(controller.signal), deadline]);
    return Response.json({ status: "ready" }, { headers: noStore });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers: noStore });
  } finally {
    clearTimeout(timer);
  }
}
