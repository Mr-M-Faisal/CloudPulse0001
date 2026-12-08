import { describe, expect, it } from "vitest";
import { incidentView } from "../monitoring/incidents.server.js";
import { summarizeUptime } from "../monitoring/monitor-analytics.server.js";
const openedAt = new Date("2026-01-01T00:00:00Z");
const now = new Date("2026-01-01T00:10:00Z");
const incident = { _id: "incident", monitorId: "monitor", ownerId: "owner", openedAt };
describe("monitor analytics", () => {
  it("calculates uptime independently for each window", () => {
    const totals = {
      dayChecks: 2,
      dayUp: 1,
      weekChecks: 4,
      weekUp: 3,
      monthChecks: 8,
      monthUp: 7,
      dayResponseMs: 100,
    };
    expect(summarizeUptime(totals)).toEqual({ last24Hours: 50, last7Days: 75, last30Days: 87.5 });
  });
  it("distinguishes no data from zero uptime", () => {
    expect(summarizeUptime(null)).toEqual({ last24Hours: null, last7Days: null, last30Days: null });
    expect(
      summarizeUptime({
        dayChecks: 0,
        dayUp: 0,
        weekChecks: 1,
        weekUp: 0,
        monthChecks: 2,
        monthUp: 1,
        dayResponseMs: 0,
      }),
    ).toEqual({ last24Hours: null, last7Days: 0, last30Days: 50 });
  });
  it("measures an open incident at the time of the response", () => {
    expect(incidentView(incident, "Site", now)).toEqual({
      id: "incident",
      monitorId: "monitor",
      name: "Site",
      status: "open",
      openedAt,
      closedAt: null,
      durationMs: 600_000,
    });
  });
  it("keeps a resolved incident's duration fixed and clamps negative durations", () => {
    const closedAt = new Date("2026-01-01T00:01:30Z");
    expect(incidentView({ ...incident, closedAt }, null, now)).toMatchObject({
      status: "resolved",
      name: null,
      closedAt,
      durationMs: 90_000,
    });
    expect(incidentView(incident, null, new Date(0)).durationMs).toBe(0);
  });
});
