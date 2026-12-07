import { type NextFunction, type Request, type Response } from "express";
import { CheckResult } from "../models/check-result.model";
import { Monitor } from "../models/monitor.model";
import { AppError } from "../utils/app-error";
import { monitorIdSchema } from "../validators/monitor.validator";
import { getMonitorAnalytics } from "../services/uptime.service";

export async function monitorHistory(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const monitorId = monitorIdSchema.parse(request.params.id);
    const monitor = await Monitor.exists({ _id: monitorId, owner: request.user?.id });
    if (!monitor) throw new AppError(404, "Monitor not found.");
    const checks = await CheckResult.find({ monitor: monitorId }).sort({ checkedAt: -1 }).limit(500).lean();
    response.status(200).json({ checks: checks.map((check) => ({ id: String(check._id), checkedAt: check.checkedAt, status: check.status, statusCode: check.statusCode, responseTimeMs: check.responseTimeMs, errorCode: check.errorCode, errorMessage: check.errorMessage })), analytics: await getMonitorAnalytics(monitor._id) });
  } catch (error) {
    next(error);
  }
}
