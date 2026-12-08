import { getAuth } from "../auth/auth.server.js";
import { smtpConfigured } from "../notifications/mail.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
import {
  defaultFailureThreshold,
  defaultMonitorInterval,
  defaultMonitorTimeout,
} from "./monitor-schema.js";
export async function requireMonitorUser(headers) {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers });
  if (!session) throw new Response("Sign in to manage monitors.", { status: 401 });
  return session.user;
}
function checkAlertPermission(user, emailAlerts) {
  if (emailAlerts && (!user.emailVerified || !smtpConfigured())) {
    throw new Response("Email alerts require SMTP configuration and a verified email.", {
      status: 400,
    });
  }
}
export async function monitorCollection() {
  const database = await getMongoDatabase();
  return database.collection("monitors");
}
function monitorView(monitor) {
  return {
    id: monitor._id,
    name: monitor.name,
    url: monitor.url,
    hostname: new URL(monitor.url).hostname,
    intervalMinutes: monitor.intervalMinutes ?? defaultMonitorInterval,
    timeoutSeconds: monitor.timeoutSeconds ?? defaultMonitorTimeout,
    failureThreshold: monitor.failureThreshold ?? defaultFailureThreshold,
    paused: monitor.paused === true,
    emailAlerts: monitor.emailAlerts === true,
    publicId: monitor.publicId ?? null,
    lastCheck: monitor.lastCheck ?? null,
    status: monitor.status ?? "pending",
  };
}
function ownedMonitor(monitor) {
  if (!monitor) throw new Response("Monitor not found.", { status: 404 });
  return monitorView(monitor);
}
export async function listOwnedMonitors(ownerId) {
  const collection = await monitorCollection();
  const rows = await collection.find({ ownerId }).sort({ createdAt: -1 }).toArray();
  return rows.map(monitorView);
}
export async function getOwnedMonitor(ownerId, id) {
  const collection = await monitorCollection();
  return ownedMonitor(await collection.findOne({ _id: id, ownerId }));
}
export async function createOwnedMonitor(user, settings) {
  checkAlertPermission(user, settings.emailAlerts);
  const collection = await monitorCollection();
  const now = new Date();
  const monitor = {
    ...settings,
    _id: crypto.randomUUID(),
    ownerId: user.id,
    createdAt: now,
    nextCheckAt: now,
    paused: false,
  };
  await collection.insertOne(monitor);
  return monitorView(monitor);
}
export async function updateOwnedMonitor(user, id, settings) {
  checkAlertPermission(user, settings.emailAlerts);
  const collection = await monitorCollection();
  const changesCheck =
    settings.url !== undefined ||
    settings.intervalMinutes !== undefined ||
    settings.timeoutSeconds !== undefined;
  const patch = Object.fromEntries(
    Object.entries(settings).filter(([, value]) => value !== undefined),
  );
  const update = changesCheck
    ? {
        $set: { ...patch, nextCheckAt: new Date(), status: "pending" },
        $unset: { lastCheck: "", checkLeaseUntil: "", checkLeaseId: "", consecutiveFailures: "" },
      }
    : settings.failureThreshold !== undefined
      ? {
          $set: { ...patch, nextCheckAt: new Date() },
          $unset: { checkLeaseUntil: "", checkLeaseId: "", consecutiveFailures: "" },
        }
      : { $set: patch };
  return ownedMonitor(
    await collection.findOneAndUpdate({ _id: id, ownerId: user.id }, update, {
      returnDocument: "after",
    }),
  );
}
export async function pauseOwnedMonitor(ownerId, id, paused) {
  const collection = await monitorCollection();
  const changed = await collection.findOneAndUpdate(
    { _id: id, ownerId, paused: paused ? { $ne: true } : true },
    {
      $set: { paused, nextCheckAt: new Date(), status: "pending" },
      $unset: { checkLeaseUntil: "", checkLeaseId: "", consecutiveFailures: "" },
    },
    { returnDocument: "after" },
  );
  return changed ? monitorView(changed) : getOwnedMonitor(ownerId, id);
}
export async function deleteOwnedMonitor(ownerId, id) {
  const collection = await monitorCollection();
  return (await collection.deleteOne({ _id: id, ownerId })).deletedCount === 1;
}
