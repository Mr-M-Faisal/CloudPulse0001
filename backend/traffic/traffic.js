import { alignTrend } from "../monitoring/monitor-trends.js";
export const minuteMs = 60_000;
export const trafficWindowMinutes = 60;
export function summarizeTraffic(now, minutes) {
  const end = Math.floor(now.getTime() / minuteMs) * minuteMs;
  const start = end - trafficWindowMinutes * minuteMs;
  const reported = minutes.filter(({ _id }) => _id.getTime() >= start && _id.getTime() < end);
  const totals = reported.reduce(
    (sum, minute) => ({
      requests: sum.requests + minute.requests,
      errors: sum.errors + minute.errors,
    }),
    { requests: 0, errors: 0 },
  );
  return {
    requestsPerSecond: reported.length ? totals.requests / (reported.length * 60) : null,
    errorRate: totals.requests ? (totals.errors / totals.requests) * 100 : null,
    reportedMinutes: reported.length,
    points: alignTrend(
      new Date(end - minuteMs),
      minuteMs,
      trafficWindowMinutes,
      reported.map(({ _id, requests }) => ({ _id, value: requests / 60 })),
    ),
  };
}
