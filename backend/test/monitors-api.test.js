// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { monitorApiResponse } from "../monitoring/monitors-api.server.js";
const handlers = vi.hoisted(() => ({
  requireMonitorUser: vi.fn(),
  createOwnedMonitor: vi.fn(),
  deleteOwnedMonitor: vi.fn(),
  getOwnedMonitor: vi.fn(),
  listOwnedMonitors: vi.fn(),
  pauseOwnedMonitor: vi.fn(),
  updateOwnedMonitor: vi.fn(),
}));
vi.mock("../monitoring/monitors.server.js", () => handlers);
const { readMonitorHistory } = vi.hoisted(() => ({ readMonitorHistory: vi.fn() }));
vi.mock("../monitoring/monitor-history.server.js", () => ({ readMonitorHistory }));
const origin = "https://cloudpulse.example.test";
const id = "d96b78cc-3963-43f1-9ce9-428a82abceea";
const user = { id: "authenticated-owner", emailVerified: true };
function writeRequest(method, body, requestOrigin = origin) {
  vi.stubEnv("BETTER_AUTH_URL", origin);
  return new Request(origin + "/api/v1/monitors", {
    method,
    headers: { Origin: requestOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});
describe("versioned monitor management", () => {
  it("returns validation errors before writing a monitor", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    const response = await monitorApiResponse(
      writeRequest("POST", { name: "Main", url: "https://example.com", timeoutSeconds: 31 }),
      "create",
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ issues: [{ field: "timeoutSeconds" }] });
    expect(handlers.createOwnedMonitor).not.toHaveBeenCalled();
  });
  it("rejects cross-origin writes before looking up the session", async () => {
    const response = await monitorApiResponse(
      writeRequest("DELETE", {}, "https://other.example.test"),
      "delete",
      id,
    );
    expect(response.status).toBe(403);
    expect(handlers.requireMonitorUser).not.toHaveBeenCalled();
    expect(handlers.deleteOwnedMonitor).not.toHaveBeenCalled();
  });
  it("passes only the changed settings and the authenticated user to a patch", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    handlers.updateOwnedMonitor.mockResolvedValue({ id, timeoutSeconds: 15 });
    const response = await monitorApiResponse(
      writeRequest("PATCH", { timeoutSeconds: 15 }),
      "update",
      id,
    );
    expect(handlers.updateOwnedMonitor).toHaveBeenCalledWith(user, id, { timeoutSeconds: 15 });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ monitor: { id, timeoutSeconds: 15 } });
  });
  it("returns 404 when the authenticated owner cannot delete the monitor", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    handlers.deleteOwnedMonitor.mockResolvedValue(false);
    const response = await monitorApiResponse(writeRequest("DELETE", {}), "delete", id);
    expect(handlers.deleteOwnedMonitor).toHaveBeenCalledWith(user.id, id);
    expect(response.status).toBe(404);
  });
  it("requires a session before listing or creating monitors", async () => {
    handlers.requireMonitorUser.mockImplementation(() => {
      throw new Response("Sign in to manage monitors.", { status: 401 });
    });
    expect(
      (await monitorApiResponse(new Request(origin + "/api/v1/monitors"), "list")).status,
    ).toBe(401);
    expect(
      (
        await monitorApiResponse(
          writeRequest("POST", { name: "Main", url: "https://example.test" }),
          "create",
        )
      ).status,
    ).toBe(401);
    expect(handlers.listOwnedMonitors).not.toHaveBeenCalled();
    expect(handlers.createOwnedMonitor).not.toHaveBeenCalled();
  });
  it("rejects an invalid monitor URL without storing it", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    const response = await monitorApiResponse(
      writeRequest("POST", { name: "Main", url: "file:///tmp/monitor" }),
      "create",
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ issues: [{ field: "url" }] });
    expect(handlers.createOwnedMonitor).not.toHaveBeenCalled();
  });
  it("paginates history after checking ownership", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    handlers.getOwnedMonitor.mockResolvedValue({ id });
    readMonitorHistory.mockResolvedValue({ checks: [], nextOffset: null });
    const url = origin + "/api/v1/monitors/" + id + "/history?limit=10&offset=5";
    expect((await monitorApiResponse(new Request(url), "history", id)).status).toBe(200);
    expect(handlers.getOwnedMonitor).toHaveBeenCalledWith(user.id, id);
    expect(readMonitorHistory).toHaveBeenCalledExactlyOnceWith(user.id, id, 10, 5);
  });
  it("does not read another account’s monitor history", async () => {
    handlers.requireMonitorUser.mockResolvedValue(user);
    handlers.getOwnedMonitor.mockRejectedValue(new Response("Monitor not found.", { status: 404 }));
    const url = origin + "/api/v1/monitors/" + id + "/history";
    expect((await monitorApiResponse(new Request(url), "history", id)).status).toBe(404);
    expect(readMonitorHistory).not.toHaveBeenCalled();
  });
});
