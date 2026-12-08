import { describe, expect, it } from "vitest";
import { checkTarget, isPublicCheckAddress, parseCheckTarget } from "../monitoring/check-target.server.js";
describe("monitor check destinations", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "169.254.169.254",
    "100.83.0.1",
    "224.1.2.3",
    "::1",
    "::ffff:127.0.0.1",
    "fd00::1",
    "fe80::1",
    "2001:db8::1",
    "2002:7f00:1::1",
  ])("rejects non-public address %s", (address) =>
    expect(isPublicCheckAddress(address)).toBe(false),
  );
  it("accepts global IPv4 and IPv6 addresses", () => {
    expect(isPublicCheckAddress("8.8.8.8")).toBe(true);
    expect(isPublicCheckAddress("2606:4700:4700::1111")).toBe(true);
  });
  it("rejects URLs with credentials or nonstandard ports", () => {
    expect(() => parseCheckTarget("https://user:pass@example.com")).toThrow();
    expect(() => parseCheckTarget("https://example.com:8443")).toThrow();
  });
  it("returns a blocked result without requesting a loopback target", async () => {
    await expect(checkTarget("http://127.0.0.1")).resolves.toMatchObject({
      ok: false,
      statusCode: null,
      reason: "Target is not a public address",
    });
  });
});
