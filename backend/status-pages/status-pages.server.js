import { MongoServerError } from "mongodb";
import { z } from "zod";
import { getMongoDatabase } from "../db/mongodb.server.js";
import { dayMs } from "../monitoring/monitor-trends.js";
async function statusPages() {
  return (await getMongoDatabase()).collection("statusPages");
}
function ownerView({ _id, name, slug, monitorIds, published }) {
  return { id: _id, name, slug, monitorIds, published };
}
export async function listStatusPages(ownerId) {
  const pages = await statusPages();
  return (await pages.find({ ownerId }).sort({ name: 1, _id: 1 }).toArray()).map(ownerView);
}
export async function getStatusPage(ownerId, id) {
  const page = await (await statusPages()).findOne({ _id: id, ownerId });
  if (!page) throw new Response("Status page not found.", { status: 404 });
  return ownerView(page);
}
export async function saveStatusPage(ownerId, settings, id) {
  const db = await getMongoDatabase();
  const pages = db.collection("statusPages");
  if (id && !(await pages.findOne({ _id: id, ownerId }, { projection: { _id: 1 } }))) {
    throw new Response("Status page not found.", { status: 404 });
  }
  const count = await db
    .collection("monitors")
    .countDocuments({ ownerId, _id: { $in: settings.monitorIds } });
  if (count !== settings.monitorIds.length) {
    throw new Response("Select services from your own monitors.", { status: 400 });
  }
  await pages.createIndex({ slug: 1 }, { unique: true });
  await pages.createIndex({ ownerId: 1 });
  try {
    if (id) {
      const page = await pages.findOneAndUpdate(
        { _id: id, ownerId },
        { $set: settings },
        { returnDocument: "after" },
      );
      if (!page) throw new Response("Status page not found.", { status: 404 });
      return ownerView(page);
    }
    const page = { ...settings, _id: crypto.randomUUID(), ownerId };
    await pages.insertOne(page);
    return ownerView(page);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new Response("This status page slug is already in use.", { status: 409 });
    }
    throw error;
  }
}
export async function deleteStatusPage(ownerId, id) {
  const deleted = await (await statusPages()).deleteOne({ _id: id, ownerId });
  if (!deleted.deletedCount) throw new Response("Status page not found.", { status: 404 });
}
const serviceProjection = { name: 1, status: 1, paused: 1 };
async function publicStatusView(db, ownerId, name, services, now) {
  const matches = { ownerId, monitorId: { $in: services.map(({ _id }) => _id) } };
  const weekStart = new Date(Math.floor(now.getTime() / dayMs) * dayMs - 6 * dayMs);
  const [uptime, incidents] = await Promise.all([
    db
      .collection("monitorChecks")
      .aggregate([
        { $match: { ...matches, checkedAt: { $gte: weekStart, $lte: now } } },
        {
          $group: {
            _id: {
              monitorId: "$monitorId",
              date: { $dateToString: { date: "$checkedAt", format: "%Y-%m-%d" } },
            },
            uptime: { $avg: { $cond: ["$ok", 100, 0] } },
          },
        },
        { $sort: { "_id.date": -1 } },
      ])
      .toArray(),
    db
      .collection("monitorIncidents")
      .find(
        {
          ...matches,
          openedAt: { $lte: now },
          $or: [
            { closedAt: { $exists: false } },
            { closedAt: { $gte: new Date(now.getTime() - 30 * dayMs) } },
          ],
        },
        { projection: { monitorId: 1, openedAt: 1, closedAt: 1 } },
      )
      .sort({ openedAt: -1, _id: -1 })
      .limit(20)
      .toArray(),
  ]);
  const names = new Map(services.map(({ _id, name }) => [_id, name]));
  return {
    name,
    services: services.map(({ _id, name, status, paused }) => ({
      name,
      status: paused ? "paused" : (status ?? "pending"),
      days: uptime
        .filter((row) => row._id.monitorId === _id)
        .map(({ _id: { date }, uptime }) => ({ date, uptime })),
    })),
    incidents: incidents.map(({ monitorId, openedAt, closedAt }) => ({
      service: names.get(monitorId),
      openedAt: openedAt.toISOString(),
      closedAt: closedAt?.toISOString() ?? null,
    })),
  };
}
export async function readPublicStatus(slug, now = new Date()) {
  const db = await getMongoDatabase();
  const monitors = db.collection("monitors");
  if (z.uuid().safeParse(slug).success) {
    const monitor = await monitors.findOne(
      { publicId: slug },
      { projection: { ...serviceProjection, ownerId: 1 } },
    );
    return monitor ? publicStatusView(db, monitor.ownerId, monitor.name, [monitor], now) : null;
  }
  const page = await db.collection("statusPages").findOne({ slug, published: true });
  if (!page) return null;
  const rows = await monitors
    .find(
      { _id: { $in: page.monitorIds }, ownerId: page.ownerId },
      { projection: serviceProjection },
    )
    .toArray();
  const storedServices = new Map(rows.map((service) => [service._id, service]));
  const services = page.monitorIds.flatMap((id) => {
    const service = storedServices.get(id);
    return service ? [service] : [];
  });
  return publicStatusView(db, page.ownerId, page.name, services, now);
}
