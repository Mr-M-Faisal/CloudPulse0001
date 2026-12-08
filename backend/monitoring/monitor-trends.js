export const hourMs = 3_600_000;
export const dayMs = 24 * hourMs;
export function alignTrend(now, intervalMs, count, buckets) {
  const end = Math.floor(now.getTime() / intervalMs) * intervalMs;
  const values = new Map(buckets.map(({ _id, value }) => [_id.getTime(), value]));
  return Array.from({ length: count }, (_, index) => {
    const start = end - (count - index - 1) * intervalMs;
    return { startsAt: new Date(start).toISOString(), value: values.get(start) ?? null };
  });
}
export function countMonitorStates(monitors) {
  const totals = { total: monitors.length, online: 0, offline: 0, paused: 0, pending: 0 };
  for (const monitor of monitors) {
    if (monitor.paused) totals.paused++;
    else if (monitor.status === "up") totals.online++;
    else if (monitor.status === "down") totals.offline++;
    else totals.pending++;
  }
  return totals;
}
