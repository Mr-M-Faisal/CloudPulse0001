import { getMongoDatabase } from "../db/mongodb.server.js";
export async function readMonitorHistory(ownerId, monitorId, limit = 24, offset = 0) {
  const db = await getMongoDatabase();
  const rows = await db
    .collection("monitorChecks")
    .find({ ownerId, monitorId })
    .sort({ checkedAt: -1, _id: -1 })
    .skip(offset)
    .limit(limit + 1)
    .toArray();
  return {
    checks: rows.slice(0, limit).map(({ _id, checkedAt, responseMs, ok, statusCode, reason }) => ({
      id: _id,
      checkedAt,
      responseMs,
      ok,
      statusCode,
      reason,
    })),
    nextOffset: rows.length > limit ? offset + limit : null,
  };
}
