import { describe, expect, it } from "vitest";
import { alignTrend, countMonitorStates, dayMs, hourMs } from "../monitoring/monitor-trends.js";
describe("monitor dashboard trends", () => {
  it("counts paused and pending monitors separately from online and offline", () => {
    expect(
      countMonitorStates([
        { status: "up" },
        { status: "down" },
        { status: "down", paused: true },
        { status: "up", paused: true },
        { status: "pending" },
        {},
      ]),
    ).toEqual({ total: 6, online: 1, offline: 1, paused: 2, pending: 2 });
  });
  it("keeps hourly buckets aligned and preserves both gaps and zero values", () => {
    const now = new Date("2026-01-02T00:30:00Z");
    const points = alignTrend(now, hourMs, 3, [
      { _id: new Date("2026-01-01T22:00:00Z"), value: 140 },
      { _id: new Date("2026-01-02T00:00:00Z"), value: 0 },
    ]);
    expect(points).toEqual([
      { startsAt: "2026-01-01T22:00:00.000Z", value: 140 },
      { startsAt: "2026-01-01T23:00:00.000Z", value: null },
      { startsAt: "2026-01-02T00:00:00.000Z", value: 0 },
    ]);
  });
  it("returns one bucket per UTC day across a month boundary", () => {
    const now = new Date("2026-02-02T18:15:00Z");
    const points = alignTrend(now, dayMs, 7, []);
    expect(points).toHaveLength(7);
    expect(points[0]).toEqual({ startsAt: "2026-01-27T00:00:00.000Z", value: null });
    expect(points.at(-1)).toEqual({ startsAt: "2026-02-02T00:00:00.000Z", value: null });
  });
});
