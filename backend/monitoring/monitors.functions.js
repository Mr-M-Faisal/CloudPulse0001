import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { getCheckAnalytics, getMonitorOverview } from "./monitor-analytics.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
import { monitorInputSchema } from "./monitor-schema.js";
import {
  createOwnedMonitor,
  deleteOwnedMonitor,
  getOwnedMonitor,
  listOwnedMonitors,
  monitorCollection,
  pauseOwnedMonitor,
  requireMonitorUser,
  updateOwnedMonitor,
} from "./monitors.server.js";
import { readMonitorHistory } from "./monitor-history.server.js";
const monitorId = z.uuid();
function requireUser() {
  return requireMonitorUser(getRequestHeaders());
}
async function requireOwner() {
  return (await requireUser()).id;
}
export const listMonitors = createServerFn({ method: "GET" }).handler(async () =>
  listOwnedMonitors(await requireOwner()),
);
export const createMonitor = createServerFn({ method: "POST" })
  .validator(monitorInputSchema)
  .handler(async ({ data }) => {
    await createOwnedMonitor(await requireUser(), data);
  });
export const updateMonitor = createServerFn({ method: "POST" })
  .validator(monitorInputSchema.extend({ id: monitorId }))
  .handler(async ({ data: { id, ...settings } }) => {
    await updateOwnedMonitor(await requireUser(), id, settings);
  });
export const setMonitorPaused = createServerFn({ method: "POST" })
  .validator(z.object({ id: monitorId, paused: z.boolean() }))
  .handler(async ({ data }) => {
    await pauseOwnedMonitor(await requireOwner(), data.id, data.paused);
  });
export const deleteMonitor = createServerFn({ method: "POST" })
  .validator(monitorId)
  .handler(async ({ data }) => {
    await deleteOwnedMonitor(await requireOwner(), data);
  });
export const monitorOverview = createServerFn({ method: "GET" }).handler(async () =>
  getMonitorOverview(await requireOwner()),
);
export const monitorHistory = createServerFn({ method: "GET" })
  .validator(monitorId)
  .handler(async ({ data: id }) => {
    const ownerId = await requireOwner();
    await getOwnedMonitor(ownerId, id);
    return (await readMonitorHistory(ownerId, id)).checks;
  });
export const monitorDetail = createServerFn({ method: "GET" })
  .validator(monitorId)
  .handler(async ({ data: id }) => {
    try {
      const ownerId = await requireOwner();
      const monitor = await getOwnedMonitor(ownerId, id);
      const db = await getMongoDatabase();
      const [history, analytics] = await Promise.all([
        readMonitorHistory(ownerId, id),
        getCheckAnalytics(db, ownerId, [id], new Date()),
      ]);
      return { kind: "ready", monitor, history: history.checks, analytics };
    } catch (error) {
      if (error instanceof Response && error.status === 401) return { kind: "unauthenticated" };
      if (error instanceof Response && error.status === 404) return { kind: "missing" };
      throw error;
    }
  });
export const setMonitorPublic = createServerFn({ method: "POST" })
  .validator(z.object({ id: monitorId, published: z.boolean() }))
  .handler(async ({ data }) => {
    const ownerId = await requireOwner();
    const collection = await monitorCollection();
    if (data.published) {
      await collection.createIndex({ publicId: 1 }, { unique: true, sparse: true });
      await collection.updateOne(
        { _id: data.id, ownerId, publicId: { $exists: false } },
        { $set: { publicId: crypto.randomUUID() } },
      );
    } else {
      await collection.updateOne({ _id: data.id, ownerId }, { $unset: { publicId: "" } });
    }
  });
