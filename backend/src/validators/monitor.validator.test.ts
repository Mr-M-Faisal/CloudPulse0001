import { describe, expect, it } from "vitest";
import { createMonitorSchema, updateMonitorSchema } from "./monitor.validator";

const validMonitor = { name: "Marketing API", url: "https://api.example.com/health", checkIntervalSeconds: 300, timeoutMs: 10_000 };

describe("monitor validation", () => {
  it("accepts a valid HTTP monitor configuration", () => {
    expect(createMonitorSchema.parse(validMonitor)).toEqual(validMonitor);
  });

  it("rejects unsupported URLs and unsafe embedded credentials", () => {
    expect(() => createMonitorSchema.parse({ ...validMonitor, url: "ftp://example.com" })).toThrow();
    expect(() => createMonitorSchema.parse({ ...validMonitor, url: "https://user:password@example.com" })).toThrow();
  });

  it("requires a monitor update to contain a permitted field", () => {
    expect(() => updateMonitorSchema.parse({})).toThrow();
    expect(updateMonitorSchema.parse({ timeoutMs: 5_000 })).toEqual({ timeoutMs: 5_000 });
  });
});
