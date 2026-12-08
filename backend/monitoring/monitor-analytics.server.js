import { incidentView } from "./incidents.server.js";
import { smtpConfigured } from "../notifications/mail.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
import { alignTrend, countMonitorStates, dayMs, hourMs } from "./monitor-trends.js";
export function summarizeUptime(totals) {
  const percentage = (passed, total) => (total > 0 ? (passed / total) * 100 : null);
  return {
    last24Hours: totals ? percentage(totals.dayUp, totals.dayChecks) : null,
    last7Days: totals ? percentage(totals.weekUp, totals.weekChecks) : null,
    last30Days: totals ? percentage(totals.monthUp, totals.monthChecks) : null,
  };
}
export async function getCheckAnalytics(db, ownerId, monitorIds, now) {
  const dayAgo = new Date(now.getTime() - dayMs);
  const weekAgo = new Date(now.getTime() - 7 * dayMs);
  const monthAgo = new Date(now.getTime() - 30 * dayMs);
  const day = { $gte: ["$checkedAt", dayAgo] };
  const week = { $gte: ["$checkedAt", weekAgo] };
  const dayUp = { $and: ["$ok", day] };
  const hourlyStart = new Date(Math.floor(now.getTime() / hourMs) * hourMs - 23 * hourMs);
  const dailyStart = new Date(Math.floor(now.getTime() / dayMs) * dayMs - 6 * dayMs);
  const aggregate = await db
    .collection("monitorChecks")
    .aggregate([
      {
        $match: {
          ownerId,
          monitorId: { $in: monitorIds },
          checkedAt: { $gte: monthAgo, $lte: now },
        },
      },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                dayChecks: { $sum: { $cond: [day, 1, 0] } },
                dayUp: { $sum: { $cond: [dayUp, 1, 0] } },
                weekChecks: { $sum: { $cond: [week, 1, 0] } },
                weekUp: { $sum: { $cond: [{ $and: ["$ok", week] }, 1, 0] } },
                monthChecks: { $sum: 1 },
                monthUp: { $sum: { $cond: ["$ok", 1, 0] } },
                dayResponseMs: { $sum: { $cond: [dayUp, "$responseMs", 0] } },
              },
            },
          ],
          response: [
            { $match: { ok: true, checkedAt: { $gte: hourlyStart } } },
            {
              $group: {
                _id: { $dateTrunc: { date: "$checkedAt", unit: "hour", timezone: "UTC" } },
                value: { $avg: "$responseMs" },
              },
            },
          ],
          uptime: [
            { $match: { checkedAt: { $gte: dailyStart } } },
            {
              $group: {
                _id: { $dateTrunc: { date: "$checkedAt", unit: "day", timezone: "UTC" } },
                value: { $avg: { $cond: ["$ok", 100, 0] } },
              },
            },
          ],
        },
      },
    ])
    .next();
  const totals = aggregate?.totals[0] ?? null;
  const uptimeByWindow = summarizeUptime(totals);
  return {
    uptime: uptimeByWindow.last30Days,
    uptimeByWindow,
    responseMs: totals?.dayUp ? Math.round(totals.dayResponseMs / totals.dayUp) : null,
    responseTrend: alignTrend(now, hourMs, 24, aggregate?.response ?? []),
    uptimeTrend: alignTrend(now, dayMs, 7, aggregate?.uptime ?? []),
  };
}
export async function getMonitorOverview(ownerId, now = new Date()) {
  const db = await getMongoDatabase();
  const owned = await db
    .collection("monitors")
    .find({ ownerId }, { projection: { name: 1, status: 1, paused: 1 } })
    .toArray();
  const names = new Map(owned.map(({ _id, name }) => [_id, name]));
  const monitorIds = [...names.keys()];
  const matches = { ownerId, monitorId: { $in: monitorIds } };
  const incidents = db.collection("monitorIncidents");
  const [analytics, openIncidents, recent] = await Promise.all([
    getCheckAnalytics(db, ownerId, monitorIds, now),
    incidents.countDocuments({ ...matches, closedAt: { $exists: false } }),
    incidents.find(matches).sort({ openedAt: -1, _id: -1 }).limit(20).toArray(),
  ]);
  return {
    ...analytics,
    monitorTotals: countMonitorStates(owned),
    openIncidents,
    emailConfigured: smtpConfigured(),
    incidents: recent.map((incident) =>
      incidentView(incident, names.get(incident.monitorId) ?? null, now),
    ),
  };
}
