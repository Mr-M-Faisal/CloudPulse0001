// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { isCrossOriginApiRequest, withSecurityHeaders } from "../lib/http-security.js";
const origin = "https://cloudpulse.example.test";
const api = "http://127.0.0.1:3000/api/v1/monitors";
afterEach(() => vi.unstubAllEnvs());
describe("HTTP security", () => {
  it.each(["POST", "PATCH", "PUT", "DELETE", "OPTIONS"])(
    "rejects cross-origin %s at the API boundary",
    (method) => {
      vi.stubEnv("BETTER_AUTH_URL", origin);
      expect(
        isCrossOriginApiRequest(
          new Request(api, { method, headers: { origin: origin + ".invalid" } }),
        ),
      ).toBe(true);
      expect(
        isCrossOriginApiRequest(new Request(api, { method, headers: { origin: "null" } })),
      ).toBe(true);
      expect(isCrossOriginApiRequest(new Request(api, { method, headers: { origin } }))).toBe(
        false,
      );
    },
  );
  it("allows navigation and direct API clients under the route's own rules", () => {
    expect(isCrossOriginApiRequest(new Request(api, { headers: { origin } }))).toBe(false);
    expect(isCrossOriginApiRequest(new Request(api, { method: "POST" }))).toBe(false);
  });
  it("adds security headers while preserving cookies and cache directives", async () => {
    vi.stubEnv("BETTER_AUTH_URL", origin);
    const headers = new Headers({ "Cache-Control": "no-store" });
    headers.append("Set-Cookie", "session=removed; Max-Age=0");
    headers.append("Set-Cookie", "profile=removed; Max-Age=0");
    const response = withSecurityHeaders(
      new Request(api),
      Response.json({ ok: true }, { headers }),
    );
    expect(response.headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([
      "session=removed; Max-Age=0",
      "profile=removed; Max-Age=0",
    ]);
    expect(await response.json()).toEqual({ ok: true });
  });
  it("provides a standard Retry-After header and omits HSTS for local HTTP", () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
    const response = withSecurityHeaders(
      new Request(api),
      new Response(null, {
        status: 429,
        headers: { "X-Retry-After": "60" },
      }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("strict-transport-security")).toBeNull();
  });
});
