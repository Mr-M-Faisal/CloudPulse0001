import { type NextFunction, type Request, type Response } from "express";
import { Incident } from "../models/incident.model";
import { AppError } from "../utils/app-error";
import { monitorIdSchema } from "../validators/monitor.validator";

function incidentResponse(incident: { _id: { toString(): string }; monitor: { toString(): string }; startedAt: Date; resolvedAt: Date | null; durationMs: number | null; failureCount: number; initialError: string | null }) {
  return { id: incident._id.toString(), monitorId: incident.monitor.toString(), startedAt: incident.startedAt, resolvedAt: incident.resolvedAt, durationMs: incident.durationMs, failureCount: incident.failureCount, initialError: incident.initialError, status: incident.resolvedAt ? "RESOLVED" : "ONGOING" };
}

export async function listIncidents(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const incidents = await Incident.find({ owner: request.user?.id }).sort({ startedAt: -1 }).limit(200);
    response.status(200).json({ incidents: incidents.map((incident) => incidentResponse(incident)) });
  } catch (error) {
    next(error);
  }
}

export async function getIncident(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const incidentId = monitorIdSchema.parse(request.params.id);
    const incident = await Incident.findOne({ _id: incidentId, owner: request.user?.id });
    if (!incident) throw new AppError(404, "Incident not found.");
    response.status(200).json({ incident: incidentResponse(incident) });
  } catch (error) {
    next(error);
  }
}
