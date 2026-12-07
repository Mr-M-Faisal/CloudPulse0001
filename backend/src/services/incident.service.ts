import { Incident } from "../models/incident.model";
import { type MonitorDocument } from "../models/monitor.model";
import { notifyIncidentEvent } from "./notification.service";

export async function recordConfirmedDowntime(monitor: MonitorDocument, occurredAt: Date, errorMessage: string | null): Promise<void> {
  const activeIncident = await Incident.findOne({ monitor: monitor._id, resolvedAt: null });
  if (activeIncident) {
    await Incident.updateOne({ _id: activeIncident._id }, { $inc: { failureCount: 1 } });
    return;
  }
  const incident = await Incident.create({ monitor: monitor._id, owner: monitor.owner, startedAt: occurredAt, failureCount: monitor.consecutiveFailureCount, initialError: errorMessage });
  await notifyIncidentEvent(incident, monitor, "DOWN", errorMessage);
}

export async function resolveActiveIncident(monitor: MonitorDocument, resolvedAt: Date): Promise<void> {
  const activeIncident = await Incident.findOne({ monitor: monitor._id, resolvedAt: null });
  if (!activeIncident) return;
  const durationMs = Math.max(0, resolvedAt.getTime() - activeIncident.startedAt.getTime());
  await Incident.updateOne(
    { _id: activeIncident._id, resolvedAt: null },
    { $set: { resolvedAt, durationMs } },
  );
  activeIncident.resolvedAt = resolvedAt;
  activeIncident.durationMs = durationMs;
  await notifyIncidentEvent(activeIncident, monitor, "RECOVERY");
}
