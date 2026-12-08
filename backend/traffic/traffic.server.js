import { createHash, randomBytes } from "node:crypto";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { getMongoDatabase } from "../db/mongodb.server.js";
import { minuteMs, summarizeTraffic, trafficWindowMinutes } from "./traffic.js";
export const trafficReport = z
  .strictObject({
    reporterId: z.uuid(),
    minute: z.iso.datetime(),
    requests: z.number().int().min(0).max(100_000_000),
    errors: z.number().int().min(0),
  })
  .refine(({ errors, requests }) => errors <= requests, "Errors cannot exceed requests.");
function keyHash(key) {
  return createHash("sha256").update(key).digest("hex");
}
function missingMonitor() {
  return new Response("Monitor not found.", { status: 404 });
}
export async function setTrafficKey(ownerId, monitorId, create) {
  const db = await getMongoDatabase();
  const key = create ? randomBytes(32).toString("base64url") : null;
  const result = await db
    .collection("monitors")
    .updateOne(
      { _id: monitorId, ownerId },
      key ? { $set: { trafficKeyHash: keyHash(key) } } : { $unset: { trafficKeyHash: "" } },
    );
  if (!result.matchedCount) throw missingMonitor();
  return key;
}
let indexes;
export async function recordTraffic(monitorId, key, readReport, now = new Date()) {
  const db = await getMongoDatabase();
  const monitor = await db
    .collection("monitors")
    .findOne({ _id: monitorId, trafficKeyHash: keyHash(key) }, { projection: { ownerId: 1 } });
  if (!monitor) throw new Response("Invalid traffic credentials.", { status: 401 });
  const report = trafficReport.parse(await readReport());
  const start = Date.parse(report.minute);
  const end = Math.floor(now.getTime() / minuteMs) * minuteMs;
  if (start % minuteMs !== 0 || start < end - trafficWindowMinutes * minuteMs || start >= end) {
    throw new Response("Report a completed UTC minute from the last hour.", { status: 400 });
  }
  const collection = db.collection("trafficBuckets");
  if (!indexes) {
    indexes = Promise.all([
      collection.createIndex({ ownerId: 1, monitorId: 1, bucket: 1 }),
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((error) => {
      indexes = undefined;
      throw error;
    });
  }
  await indexes;
  const _id = [monitorId, report.reporterId, start].join(":");
  const snapshot = {
    ownerId: monitor.ownerId,
    monitorId,
    bucket: new Date(start),
    requests: report.requests,
    errors: report.errors,
    expiresAt: new Date(start + 24 * 60 * minuteMs),
  };
  let saved;
  try {
    saved = await collection.findOneAndUpdate(
      { _id },
      { $setOnInsert: snapshot },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    saved = await collection.findOne({ _id });
  }
  if (!saved || saved.requests !== report.requests || saved.errors !== report.errors) {
    throw new Response("This reporter already submitted a different snapshot for that minute.", {
      status: 409,
    });
  }
}
export async function readTraffic(ownerId, monitorId, now = new Date()) {
  const db = await getMongoDatabase();
  const monitor = await db
    .collection("monitors")
    .findOne({ _id: monitorId, ownerId }, { projection: { trafficKeyHash: 1 } });
  if (!monitor) throw missingMonitor();
  const end = Math.floor(now.getTime() / minuteMs) * minuteMs;
  const minutes = await db
    .collection("trafficBuckets")
    .aggregate([
      {
        $match: {
          monitorId,
          ownerId,
          bucket: { $gte: new Date(end - trafficWindowMinutes * minuteMs), $lt: new Date(end) },
        },
      },
      { $group: { _id: "$bucket", requests: { $sum: "$requests" }, errors: { $sum: "$errors" } } },
    ])
    .toArray();
  return { connected: Boolean(monitor.trafficKeyHash), ...summarizeTraffic(now, minutes) };
}
