import { type NextFunction, type Request, type Response } from "express";
import { Monitor, type MonitorDocument } from "../models/monitor.model";
import { AppError } from "../utils/app-error";
import { createMonitorSchema, monitorIdSchema, updateMonitorSchema } from "../validators/monitor.validator";

function monitorResponse(monitor: MonitorDocument) {
  return {
    id: monitor._id.toString(),
    name: monitor.name,
    url: monitor.url,
    checkIntervalSeconds: monitor.checkIntervalSeconds,
    timeoutMs: monitor.timeoutMs,
    isPaused: monitor.isPaused,
    latestStatus: monitor.latestStatus,
    latestResponseTimeMs: monitor.latestResponseTimeMs,
    lastCheckedAt: monitor.lastCheckedAt,
    lastError: monitor.lastError,
    consecutiveFailureCount: monitor.consecutiveFailureCount,
    nextCheckAt: monitor.nextCheckAt,
    createdAt: monitor.createdAt,
    updatedAt: monitor.updatedAt,
  };
}

async function ownedMonitor(request: Request): Promise<MonitorDocument> {
  const monitorId = monitorIdSchema.parse(request.params.id);
  const monitor = await Monitor.findOne({ _id: monitorId, owner: request.user?.id });
  if (!monitor) throw new AppError(404, "Monitor not found.");
  return monitor as MonitorDocument;
}

export async function createMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const data = createMonitorSchema.parse(request.body);
    const monitor = await Monitor.create({ ...data, owner: request.user?.id });
    response.status(201).json({ monitor: monitorResponse(monitor as MonitorDocument) });
  } catch (error) {
    next(error);
  }
}

export async function listMonitors(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitors = await Monitor.find({ owner: request.user?.id }).sort({ createdAt: -1 });
    response.status(200).json({ monitors: monitors.map((monitor) => monitorResponse(monitor as MonitorDocument)) });
  } catch (error) {
    next(error);
  }
}

export async function getMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    response.status(200).json({ monitor: monitorResponse(await ownedMonitor(request)) });
  } catch (error) {
    next(error);
  }
}

export async function updateMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitor = await ownedMonitor(request);
    Object.assign(monitor, updateMonitorSchema.parse(request.body));
    monitor.nextCheckAt = new Date();
    await monitor.save();
    response.status(200).json({ monitor: monitorResponse(monitor) });
  } catch (error) {
    next(error);
  }
}

export async function deleteMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitor = await ownedMonitor(request);
    await monitor.deleteOne();
    response.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function pauseMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitor = await ownedMonitor(request);
    monitor.isPaused = true;
    monitor.latestStatus = "PAUSED";
    monitor.checkLeaseUntil = null;
    await monitor.save();
    response.status(200).json({ monitor: monitorResponse(monitor) });
  } catch (error) {
    next(error);
  }
}

export async function resumeMonitor(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitor = await ownedMonitor(request);
    monitor.isPaused = false;
    monitor.latestStatus = "PENDING";
    monitor.nextCheckAt = new Date();
    monitor.checkLeaseUntil = null;
    await monitor.save();
    response.status(200).json({ monitor: monitorResponse(monitor) });
  } catch (error) {
    next(error);
  }
}
