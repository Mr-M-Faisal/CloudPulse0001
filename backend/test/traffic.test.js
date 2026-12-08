import { describe, expect, it } from "vitest";
import { summarizeTraffic } from "../traffic/traffic.js";
const now = new Date("2026-12-08T13:30:45.000Z");
const last = new Date("2026-12-08T13:29:00.000Z");
const earlier = new Date("2026-12-08T13:27:00.000Z");
describe("monitor traffic metrics", () => {
  it("averages request throughput across reported minutes and weights the error rate by requests", () => {
    const result = summarizeTraffic(now, [
      { _id: last, requests: 300, errors: 20 },
      { _id: earlier, requests: 60, errors: 10 },
      { _id: new Date("2026-12-08T13:30:00.000Z"), requests: 1000, errors: 200 },
      { _id: new Date("2026-12-08T12:29:00.000Z"), requests: 1000, errors: 300 },
    ]);
    expect(result.requestsPerSecond).toBe(3);
    expect(result.errorRate).toBeCloseTo(8.3333, 4);
    expect(result.reportedMinutes).toBe(2);
    expect(result.points).toHaveLength(60);
    expect(result.points.slice(-3)).toEqual([
      { startsAt: earlier.toISOString(), value: 1 },
      { startsAt: "2026-12-08T13:28:00.000Z", value: null },
      { startsAt: last.toISOString(), value: 5 },
    ]);
  });
  it("distinguishes reported zero traffic from an absent report", () => {
    const empty = summarizeTraffic(now, []);
    expect(empty.requestsPerSecond).toBeNull();
    expect(empty.errorRate).toBeNull();
    const idle = summarizeTraffic(now, [{ _id: last, requests: 0, errors: 0 }]);
    expect(idle.requestsPerSecond).toBe(0);
    expect(idle.errorRate).toBeNull();
    expect(idle.reportedMinutes).toBe(1);
    expect(idle.points.at(-1)?.value).toBe(0);
  });
});
