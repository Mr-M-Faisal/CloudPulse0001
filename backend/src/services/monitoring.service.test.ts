import { beforeEach, describe, expect, it } from "vitest";
import { checkMonitorUrl, nextStatus } from "./monitoring.service";
import { isBlockedAddress } from "./ssrf.service";

describe("monitoring safeguards", () => {
  beforeEach(() => { process.env.MONITOR_FAILURE_THRESHOLD = "3"; });

  it("recognizes private and loopback network addresses", () => {
    expect(isBlockedAddress("127.0.0.1", 4)).toBe(true);
    expect(isBlockedAddress("10.1.2.3", 4)).toBe(true);
    expect(isBlockedAddress("::1", 6)).toBe(true);
    expect(isBlockedAddress("8.8.8.8", 4)).toBe(false);
  });

  it("blocks localhost before an outbound request is made", async () => {
    await expect(checkMonitorUrl("http://localhost:3000", 1_000)).resolves.toMatchObject({ status: "DOWN", errorCode: "UNSAFE_TARGET" });
  });

  it("requires the configured number of consecutive failures before DOWN", () => {
    const failure = { status: "DOWN" as const, statusCode: null, responseTimeMs: null, errorCode: "TIMEOUT", errorMessage: "Timed out" };
    expect(nextStatus("UP", 0, failure)).toEqual({ latestStatus: "UP", consecutiveFailureCount: 1 });
    expect(nextStatus("UP", 2, failure)).toEqual({ latestStatus: "DOWN", consecutiveFailureCount: 3 });
    expect(nextStatus("DOWN", 4, { ...failure, status: "UP" })).toEqual({ latestStatus: "UP", consecutiveFailureCount: 0 });
  });
});
