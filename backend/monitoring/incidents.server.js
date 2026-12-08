import { getMongoDatabase } from "../db/mongodb.server.js";
export function incidentView(incident, monitorName, now) {
  const closedAt = incident.closedAt ?? null;
  return {
    id: incident._id,
    monitorId: incident.monitorId,
    name: monitorName,
    status: closedAt ? "resolved" : "open",
    openedAt: incident.openedAt,
    closedAt,
    durationMs: Math.max(0, (closedAt ?? now).getTime() - incident.openedAt.getTime()),
  };
}
export async function listOwnedIncidents(ownerId, limit, offset) {
  const db = await getMongoDatabase();
  const rows = await db
    .collection("monitorIncidents")
    .find({ ownerId })
    .sort({ openedAt: -1, _id: -1 })
    .skip(offset)
    .limit(limit + 1)
    .toArray();
  const page = rows.slice(0, limit);
  const monitors = await db
    .collection("monitors")
    .find(
      { ownerId, _id: { $in: page.map(({ monitorId }) => monitorId) } },
      { projection: { name: 1 } },
    )
    .toArray();
  const names = new Map(monitors.map(({ _id, name }) => [_id, name]));
  const now = new Date();
  return {
    incidents: page.map((incident) =>
      incidentView(incident, names.get(incident.monitorId) ?? null, now),
    ),
    nextOffset: rows.length > limit ? offset + limit : null,
  };
}
export async function getOwnedIncident(ownerId, id) {
  const db = await getMongoDatabase();
  const incident = await db.collection("monitorIncidents").findOne({ _id: id, ownerId });
  if (!incident) throw new Response("Incident not found.", { status: 404 });
  const monitor = await db
    .collection("monitors")
    .findOne({ _id: incident.monitorId, ownerId }, { projection: { name: 1 } });
  return incidentView(incident, monitor?.name ?? null, new Date());
}
