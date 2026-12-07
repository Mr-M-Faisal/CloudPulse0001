import { type NextFunction, type Request, type Response } from "express";
import { CheckResult } from "../models/check-result.model";
import { Incident } from "../models/incident.model";
import { Monitor } from "../models/monitor.model";

export async function dashboardSummary(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const owner = request.user?.id;
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1_000);
    const [totalMonitors, onlineMonitors, offlineMonitors, pausedMonitors, ownerMonitors, recentIncidents] = await Promise.all([
      Monitor.countDocuments({ owner }),
      Monitor.countDocuments({ owner, latestStatus: "UP" }),
      Monitor.countDocuments({ owner, latestStatus: "DOWN" }),
      Monitor.countDocuments({ owner, isPaused: true }),
      Monitor.find({ owner }).select("_id").lean(),
      Incident.find({ owner }).sort({ startedAt: -1 }).limit(5).populate("monitor", "name").lean(),
    ]);
    const monitorIds = ownerMonitors.map((monitor) => monitor._id);
    const [checkSummary] = monitorIds.length ? await CheckResult.aggregate<{ totalChecks: number; successfulChecks: number; averageResponseTimeMs: number | null }>([
      { $match: { monitor: { $in: monitorIds }, checkedAt: { $gte: yesterday } } },
      { $group: { _id: null, totalChecks: { $sum: 1 }, successfulChecks: { $sum: { $cond: [{ $eq: ["$status", "UP"] }, 1, 0] } }, averageResponseTimeMs: { $avg: "$responseTimeMs" } } },
    ]) : [];
    response.status(200).json({
      summary: {
        totalMonitors,
        onlineMonitors,
        offlineMonitors,
        pausedMonitors,
        overallUptimePercentage: checkSummary?.totalChecks ? Number(((checkSummary.successfulChecks / checkSummary.totalChecks) * 100).toFixed(3)) : null,
        averageResponseTimeMs: checkSummary?.averageResponseTimeMs === null || checkSummary?.averageResponseTimeMs === undefined ? null : Math.round(checkSummary.averageResponseTimeMs),
      },
      recentIncidents: recentIncidents.map((incident) => {
        const monitor = incident.monitor as unknown as { _id?: { toString(): string }; name?: string } | null;
        return { id: String(incident._id), monitorId: monitor?._id ? String(monitor._id) : null, monitorName: monitor?.name ?? "Deleted monitor", startedAt: incident.startedAt, resolvedAt: incident.resolvedAt, durationMs: incident.durationMs, status: incident.resolvedAt ? "RESOLVED" : "ONGOING" };
      }),
    });
  } catch (error) {
    next(error);
  }
}
