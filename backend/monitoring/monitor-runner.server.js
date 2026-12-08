import { deliverMonitorAlerts, queueMonitorAlert } from "../notifications/monitor-alerts.server.js";
import { checkTarget } from "./check-target.server.js";
import { defaultFailureThreshold, defaultMonitorInterval } from "./monitor-schema.js";
export async function createMonitorRunner(db) {
  const monitors = db.collection("monitors");
  const history = db.collection("monitorChecks");
  const incidents = db.collection("monitorIncidents");
  await Promise.all([
    monitors.createIndex({ paused: 1, nextCheckAt: 1, checkLeaseUntil: 1 }),
    history.createIndex({ checkedAt: 1 }, { expireAfterSeconds: 31 * 86_400 }),
    history.createIndex({ ownerId: 1, monitorId: 1, checkedAt: -1 }),
    incidents.createIndex({ ownerId: 1, openedAt: -1 }),
  ]);
  async function persistCheck(event) {
    await history.updateOne({ _id: event._id }, { $setOnInsert: event }, { upsert: true });
    if (event.incident?.action === "open") {
      const incident = {
        _id: event.incident.id,
        monitorId: event.monitorId,
        ownerId: event.ownerId,
        openedAt: event.checkedAt,
      };
      await incidents.updateOne(
        { _id: incident._id },
        { $setOnInsert: incident },
        { upsert: true },
      );
    } else if (event.incident?.action === "close") {
      await incidents.updateOne(
        { _id: event.incident.id },
        { $set: { closedAt: event.checkedAt } },
      );
    }
    await queueMonitorAlert(db, event);
    await monitors.updateOne(
      { _id: event.monitorId, "pendingCheck._id": event._id },
      { $unset: { pendingCheck: "" } },
    );
  }
  return async function runCycle(signal) {
    for await (const monitor of monitors.find({ pendingCheck: { $exists: true } }).limit(20)) {
      if (monitor.pendingCheck) await persistCheck(monitor.pendingCheck);
    }
    for (let count = 0; count < 20 && !signal.aborted; count++) {
      const now = new Date();
      const checkLeaseId = crypto.randomUUID();
      const monitor = await monitors.findOneAndUpdate(
        {
          paused: { $ne: true },
          pendingCheck: { $exists: false },
          $and: [
            { $or: [{ nextCheckAt: { $exists: false } }, { nextCheckAt: { $lte: now } }] },
            { $or: [{ checkLeaseUntil: { $exists: false } }, { checkLeaseUntil: { $lte: now } }] },
          ],
        },
        { $set: { checkLeaseId, checkLeaseUntil: new Date(now.getTime() + 60_000) } },
        { sort: { nextCheckAt: 1, _id: 1 }, returnDocument: "after" },
      );
      if (!monitor) break;
      const check = await checkTarget(monitor.url, monitor.timeoutSeconds);
      const consecutiveFailures = check.ok ? 0 : (monitor.consecutiveFailures ?? 0) + 1;
      const failureThreshold = monitor.failureThreshold ?? defaultFailureThreshold;
      const confirmed = consecutiveFailures >= failureThreshold;
      const status = check.ok
        ? "up"
        : confirmed || monitor.openIncidentId
          ? "down"
          : (monitor.status ?? "pending");
      const intervalMs = (monitor.intervalMinutes ?? defaultMonitorInterval) * 60_000;
      const nextCheckAt = new Date(Date.now() + intervalMs);
      const openIncidentId = monitor.openIncidentId;
      let incident = null;
      if (check.ok && openIncidentId) incident = { id: openIncidentId, action: "close" };
      if (!check.ok && confirmed && !openIncidentId)
        incident = { id: checkLeaseId, action: "open" };
      const pendingCheck = {
        ...check,
        _id: checkLeaseId,
        monitorId: monitor._id,
        ownerId: monitor.ownerId,
        emailAlerts: monitor.emailAlerts === true,
        incident,
      };
      const stored = await monitors.updateOne(
        { _id: monitor._id, checkLeaseId, paused: { $ne: true } },
        {
          $set: {
            lastCheck: check,
            status,
            consecutiveFailures,
            nextCheckAt,
            pendingCheck,
            ...(incident?.action === "open" ? { openIncidentId: incident.id } : {}),
          },
          $unset: {
            checkLeaseId: "",
            checkLeaseUntil: "",
            ...(incident?.action === "close" ? { openIncidentId: "" } : {}),
          },
        },
      );
      if (stored.modifiedCount > 0) await persistCheck(pendingCheck);
    }
    if (!signal.aborted) await deliverMonitorAlerts(db);
  };
}
