import { CheckResult } from "../models/check-result.model";

export type UptimeSummary = { periodHours: number; totalChecks: number; successfulChecks: number; uptimePercentage: number | null; averageResponseTimeMs: number | null };

export function summarizeChecks(periodHours: number, totalChecks: number, successfulChecks: number, averageResponseTimeMs: number | null): UptimeSummary {
  return { periodHours, totalChecks, successfulChecks, uptimePercentage: totalChecks ? Number(((successfulChecks / totalChecks) * 100).toFixed(3)) : null, averageResponseTimeMs: averageResponseTimeMs === null ? null : Math.round(averageResponseTimeMs) };
}

export async function getUptimeSummary(monitorId: unknown, periodHours: number): Promise<UptimeSummary> {
  const from = new Date(Date.now() - periodHours * 60 * 60 * 1_000);
  const [summary] = await CheckResult.aggregate<{ totalChecks: number; successfulChecks: number; averageResponseTimeMs: number | null }>([
    { $match: { monitor: monitorId, checkedAt: { $gte: from } } },
    { $group: { _id: null, totalChecks: { $sum: 1 }, successfulChecks: { $sum: { $cond: [{ $eq: ["$status", "UP"] }, 1, 0] } }, averageResponseTimeMs: { $avg: "$responseTimeMs" } } },
  ]);
  return summarizeChecks(periodHours, summary?.totalChecks ?? 0, summary?.successfulChecks ?? 0, summary?.averageResponseTimeMs ?? null);
}

export async function getMonitorAnalytics(monitorId: unknown): Promise<{ uptime: UptimeSummary[] }> {
  return { uptime: await Promise.all([24, 24 * 7, 24 * 30].map((periodHours) => getUptimeSummary(monitorId, periodHours))) };
}
