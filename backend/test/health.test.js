import { afterEach, describe, expect, it, vi } from "vitest";
import { livenessResponse, readinessResponse } from "../app/health.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
vi.mock("../db/mongodb.server.js", () => ({ getMongoDatabase: vi.fn() }));
const connect = vi.mocked(getMongoDatabase);
afterEach(() => {
  connect.mockReset();
  vi.useRealTimers();
});
describe("health responses", () => {
  it("reports liveness independently of MongoDB", async () => {
    const response = livenessResponse();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "alive" });
    expect(connect).not.toHaveBeenCalled();
  });
  it("reports readiness only after the database responds to a ping", async () => {
    const command = vi.fn().mockResolvedValue({ ok: 1 });
    connect.mockResolvedValue({ command });
    const response = await readinessResponse();
    expect(command).toHaveBeenCalledWith({ ping: 1 }, { signal: expect.any(AbortSignal) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ready" });
  });
  it("returns a generic 503 if the database ping fails", async () => {
    const command = vi.fn().mockRejectedValue(new Error("Internal database address"));
    connect.mockResolvedValue({ command });
    const response = await readinessResponse();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "unavailable" });
  });
  it("limits how long the readiness endpoint waits for MongoDB", async () => {
    vi.useFakeTimers();
    let finishConnection = () => {};
    const command = vi.fn();
    connect.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishConnection = () => resolve({ command });
        }),
    );
    const pending = readinessResponse();
    await vi.advanceTimersByTimeAsync(3_000);
    expect((await pending).status).toBe(503);
    finishConnection();
    await Promise.resolve();
    expect(command).not.toHaveBeenCalled();
  });
});
