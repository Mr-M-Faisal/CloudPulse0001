// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { versionedAuthResponse } from "../auth/auth-api.server.js";
const handler = vi.hoisted(() => vi.fn());
vi.mock("../auth/auth.server.js", () => ({ handleAuthHttp: handler }));
const user = {
  id: "user-1",
  name: "CloudPulse Tester",
  email: "tester@example.test",
  emailVerified: false,
};
const origin = "https://cloudpulse.example.test";
const cookie = "session=example; HttpOnly; Secure; SameSite=Lax; Path=/";
beforeEach(() => {
  handler.mockReset();
});
describe("versioned authentication API", () => {
  it.each([
    ["register", "sign-up/email", 201],
    ["login", "sign-in/email", 200],
  ])(
    "maps %s and returns a user plus a session cookie",
    async (operation, internalPath, status) => {
      handler.mockResolvedValue(
        Response.json(
          { user: { ...user, privateField: "hidden" }, token: "private-token" },
          { headers: { "Set-Cookie": cookie } },
        ),
      );
      const request = new Request(origin + "/api/v1/auth/" + operation, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: "test-password" }),
      });
      const response = await versionedAuthResponse(request, operation);
      expect(response.status).toBe(status);
      const forwarded = handler.mock.calls[0]?.[0];
      expect(new URL(forwarded.url).pathname).toBe("/api/auth/" + internalPath);
      expect(forwarded.method).toBe("POST");
      expect(forwarded.headers.get("origin")).toBe(origin);
      expect(await forwarded.text()).toBe(
        JSON.stringify({ email: user.email, password: "test-password" }),
      );
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.getSetCookie()).toEqual([cookie]);
      expect(await response.json()).toEqual({ user: { ...user, image: null } });
    },
  );
  it("uses the incoming cookie and returns only the authenticated profile", async () => {
    handler.mockImplementation(async (request) => {
      expect(new URL(request.url).pathname).toBe("/api/auth/get-session");
      expect(request.headers.get("cookie")).toBe("session=example");
      return Response.json({ user, session: { token: "private-token" } });
    });
    const request = new Request(origin + "/api/v1/auth/me", {
      headers: { Cookie: "session=example" },
    });
    const response = await versionedAuthResponse(request, "me");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: { ...user, image: null } });
  });
  it("returns 401 when no session is present", async () => {
    handler.mockResolvedValue(Response.json(null));
    const response = await versionedAuthResponse(new Request(origin + "/api/v1/auth/me"), "me");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Sign in to continue." });
  });
  it("returns logout cookie cleanup headers independently", async () => {
    const cookies = [
      "session=; Max-Age=0; HttpOnly; Path=/",
      "session_data=; Max-Age=0; HttpOnly; Path=/",
    ];
    const headers = new Headers();
    for (const value of cookies) headers.append("Set-Cookie", value);
    handler.mockImplementation((request) => {
      expect(new URL(request.url).pathname).toBe("/api/auth/sign-out");
      expect(request.headers.get("cookie")).toBe("session=example");
      return Response.json({ success: true }, { headers });
    });
    const request = new Request(origin + "/api/v1/auth/logout", {
      method: "POST",
      headers: { Cookie: "session=example" },
    });
    const response = await versionedAuthResponse(request, "logout");
    expect(response.headers.getSetCookie()).toEqual(cookies);
    expect(await response.json()).toEqual({ success: true });
  });
  it("preserves auth failure status and rate-limit headers", async () => {
    handler.mockResolvedValue(
      Response.json(
        { code: "TOO_MANY_REQUESTS", message: "Try again later", internal: "hidden" },
        { status: 429, headers: { "Retry-After": "10" } },
      ),
    );
    const response = await versionedAuthResponse(
      new Request(origin + "/api/v1/auth/login", { method: "POST" }),
      "login",
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("10");
    expect(await response.json()).toEqual({
      code: "TOO_MANY_REQUESTS",
      message: "Try again later",
    });
  });
  it("keeps server details out of unavailable responses", async () => {
    handler.mockRejectedValue(
      Response.json({ message: "Private diagnostic information" }, { status: 503 }),
    );
    const response = await versionedAuthResponse(new Request(origin + "/api/v1/auth/me"), "me");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ message: "Authentication is unavailable." });
  });
});
