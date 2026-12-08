// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trafficResponse } from "../traffic/traffic-api.server.js";
const services = vi.hoisted(() => ({
  requireMonitorUser: vi.fn(),
  readTraffic: vi.fn(),
  recordTraffic: vi.fn(),
  setTrafficKey: vi.fn(),
}));
vi.mock("../monitoring/monitors.server.js", () => ({ requireMonitorUser: services.requireMonitorUser }));
vi.mock("../traffic/traffic.server.js", () => services);
const origin = "http://localhost:3000";
const id = "c61559ef-3357-414a-b61a-c49f7a03ebbc";
const path = origin + "/api/v1/monitors/" + id + "/traffic";
const token = "0".repeat(43);
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", origin);
  services.requireMonitorUser.mockResolvedValue({ id: "owner" });
});
afterEach(() => vi.unstubAllEnvs());
describe("traffic requests", () => {
  it("rejects browser writes from other origins before looking up the user", async () => {
    const response = await trafficResponse(
      new Request(path, { method: "PUT", headers: { origin: "https://other.test" } }),
      id,
    );
    expect(response.status).toBe(403);
    expect(services.requireMonitorUser).not.toHaveBeenCalled();
  });
  it("returns a write-only key for an owned monitor without caching it", async () => {
    services.setTrafficKey.mockResolvedValue(token);
    const response = await trafficResponse(
      new Request(path, { method: "PUT", headers: { origin } }),
      id,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(services.setTrafficKey).toHaveBeenCalledExactlyOnceWith("owner", id, true);
    expect(await response.json()).toEqual({ key: token });
  });
  it("requires a bearer key for ingestion and does not use a browser session", async () => {
    const missing = await trafficResponse(new Request(path, { method: "POST", body: "{}" }), id);
    expect(missing.status).toBe(401);
    expect(services.recordTraffic).not.toHaveBeenCalled();
    services.recordTraffic.mockImplementation(async (_id, _token, read) =>
      expect(await read()).toEqual({ requests: 4 }),
    );
    const valid = await trafficResponse(
      new Request(path, {
        method: "POST",
        headers: { authorization: "Bearer " + token },
        body: '{"requests":4}',
      }),
      id,
    );
    expect(valid.status).toBe(204);
    expect(services.requireMonitorUser).not.toHaveBeenCalled();
  });
  it("rejects an oversized body before decoding JSON", async () => {
    services.recordTraffic.mockImplementation(async (_id, _token, read) => {
      await read();
    });
    const response = await trafficResponse(
      new Request(path, {
        method: "POST",
        headers: { authorization: "Bearer " + token },
        body: "x".repeat(2049),
      }),
      id,
    );
    expect(response.status).toBe(413);
  });
});
