import { describe, expect, it } from "vitest";

import { monitorInputSchema } from "../../backend/monitor-schema";

describe("monitor input schema", () => {
  it("accepts named HTTP and HTTPS service URLs", () => {
    expect(
      monitorInputSchema.safeParse({
        name: "CloudPulse API",
        url: "https://api.example.com/health",
      }).success,
    ).toBe(true);
    expect(
      monitorInputSchema.safeParse({
        name: "Local test site",
        url: "http://example.com/health",
      }).success,
    ).toBe(true);
  });

  it("rejects URLs that are not HTTP or HTTPS", () => {
    expect(
      monitorInputSchema.safeParse({
        name: "File target",
        url: "ftp://example.com/health",
      }).success,
    ).toBe(false);
  });

  it("requires a monitor name", () => {
    expect(
      monitorInputSchema.safeParse({
        name: "   ",
        url: "https://example.com/health",
      }).success,
    ).toBe(false);
  });
});