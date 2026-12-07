import { describe, expect, it } from "vitest";
import { summarizeChecks } from "./uptime.service";

describe("uptime summaries", () => {
  it("calculates check-based uptime and rounds response time", () => {
    expect(summarizeChecks(24, 8, 6, 123.6)).toEqual({ periodHours: 24, totalChecks: 8, successfulChecks: 6, uptimePercentage: 75, averageResponseTimeMs: 124 });
  });

  it("returns null metrics where no checks have occurred", () => {
    expect(summarizeChecks(168, 0, 0, null)).toEqual({ periodHours: 168, totalChecks: 0, successfulChecks: 0, uptimePercentage: null, averageResponseTimeMs: null });
  });
});
