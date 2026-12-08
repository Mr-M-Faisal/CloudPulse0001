// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClientAddress } from "../lib/client-ip.js";
import { releaseConfigIssues } from "../tooling/release-config.js";
afterEach(() => vi.unstubAllEnvs());
describe("client attribution behind a proxy", () => {
  it("ignores forwarded addresses without an explicitly trusted peer", () => {
    vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", "");
    expect(authClientAddress("10.0.1.3", "192.0.2.1")).toBe("10.0.1.3");
    vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", "10.0.1.0/24");
    expect(authClientAddress("10.0.2.3", "192.0.2.1")).toBe("10.0.2.3");
    expect(authClientAddress(undefined, "192.0.2.1")).toBeUndefined();
  });
  it("uses the last address appended by a trusted proxy, including IPv6", () => {
    vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", "10.0.1.0/24, 2001:db8:1::/64");
    expect(authClientAddress("::ffff:10.0.1.8", "192.0.2.200, 198.51.100.6")).toBe("198.51.100.6");
    expect(authClientAddress("2001:db8:1::10", "192.0.2.200, 2001:db8::5")).toBe("2001:db8::5");
    expect(authClientAddress("10.0.1.8", "192.0.2.200, invalid")).toBe("10.0.1.8");
  });
  it("ignores a malformed CIDR list or all-address trust rule", () => {
    for (const list of ["10.0.1.0/24,wrong", "0.0.0.0/0", "::/0"]) {
      vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", list);
      expect(authClientAddress("10.0.1.8", "192.0.2.1")).toBe("10.0.1.8");
    }
  });
});
describe("release settings", () => {
  beforeEach(() => {
    vi.stubEnv("BETTER_AUTH_URL", "https://cloudpulse.example.com");
    vi.stubEnv("BETTER_AUTH_SECRET", "development-fixture-that-is-long-enough");
    vi.stubEnv("MONGODB_URI", "mongodb+srv://cloudpulse.example.com");
    vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", "");
    vi.stubEnv("NODE_TLS_REJECT_UNAUTHORIZED", "");
    for (const name of ["SMTP_HOST", "SMTP_FROM", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD"])
      vi.stubEnv(name, "");
  });
  it("accepts encrypted Atlas settings and optional email", () => {
    expect(releaseConfigIssues(false)).toEqual([]);
  });
  it.each([
    "tls=false",
    "tlsInsecure=true",
    "tlsAllowInvalidCertificates=true",
    "tlsAllowInvalidHostnames=true",
  ])("rejects MongoDB settings that weaken TLS (%s)", (option) => {
    vi.stubEnv("MONGODB_URI", "mongodb+srv://cloudpulse.example.com/?" + option);
    expect(releaseConfigIssues(false)).toEqual([
      "MONGODB_URI must use TLS with certificate and hostname validation.",
    ]);
  });
  it("flags missing SMTP settings when required, and partial settings whenever present", () => {
    expect(releaseConfigIssues(true)).toContain("SMTP settings are missing or incomplete.");
    vi.stubEnv("SMTP_HOST", "mail.example.com");
    expect(releaseConfigIssues(false)).toContain("SMTP settings are missing or incomplete.");
  });
  it("flags a development origin and invalid proxy configuration", () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
    vi.stubEnv("CLOUDPULSE_TRUSTED_PROXY_CIDRS", "all");
    expect(releaseConfigIssues(false)).toEqual([
      "BETTER_AUTH_URL must be the public HTTPS origin.",
      "CLOUDPULSE_TRUSTED_PROXY_CIDRS must list valid IPv4 or IPv6 subnets.",
    ]);
  });
});
