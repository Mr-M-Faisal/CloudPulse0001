// @vitest-environment node
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMonitorRunner } from "../monitoring/monitor-runner.server.js";
const { lookup, request, queueMonitorAlert } = vi.hoisted(() => ({
  lookup: vi.fn(),
  request: vi.fn(),
  queueMonitorAlert: vi.fn(),
}));
vi.mock("node:dns/promises", () => ({ lookup }));
vi.mock("node:https", () => ({ request }));
vi.mock("../notifications/monitor-alerts.server.js", () => ({
  queueMonitorAlert,
  deliverMonitorAlerts: vi.fn(),
}));
beforeEach(() => {
  lookup.mockReset();
  request.mockReset();
  queueMonitorAlert.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});
async function workerFixture(overrides = {}) {
  const monitor = {
    _id: "monitor",
    ownerId: "owner",
    name: "Example",
    url: "https://example.test",
    createdAt: new Date(),
    ...overrides,
  };
  const monitors = {
    createIndex: vi.fn(),
    find: vi.fn().mockReturnValue({ limit: () => [] }),
    findOneAndUpdate: vi.fn().mockResolvedValue(null),
    updateOne: vi.fn(async (_filter, update) => {
      if (update.$set) Object.assign(monitor, update.$set);
      for (const field of Object.keys(update.$unset ?? {})) Reflect.deleteProperty(monitor, field);
      return { modifiedCount: 1 };
    }),
  };
  const history = { createIndex: vi.fn(), updateOne: vi.fn() };
  const incidents = { createIndex: vi.fn(), updateOne: vi.fn() };
  const collections = new Map([
    ["monitors", monitors],
    ["monitorChecks", history],
    ["monitorIncidents", incidents],
  ]);
  const db = { collection: (name) => collections.get(name) };
  const run = await createMonitorRunner(db);
  const tick = () => {
    monitors.findOneAndUpdate.mockResolvedValueOnce({ ...monitor });
    return run(new AbortController().signal);
  };
  return { monitor, monitors, history, incidents, run, tick };
}
function failDns() {
  lookup.mockRejectedValueOnce(Object.assign(new Error("lookup failed"), { code: "ENOTFOUND" }));
}
function returnHttp(statusCode) {
  lookup.mockResolvedValueOnce([{ address: "8.8.8.8", family: 4 }]);
  request.mockImplementationOnce((_options, respond) =>
    Object.assign(new EventEmitter(), {
      end: () => respond({ statusCode, destroy: vi.fn() }),
    }),
  );
}
describe("monitoring worker", () => {
  it("records DNS failures and keeps the legacy threshold of two", async () => {
    const { monitor, history, incidents, tick } = await workerFixture();
    failDns();
    await tick();
    expect(monitor.status).toBe("pending");
    expect(monitor.consecutiveFailures).toBe(1);
    expect(monitor.lastCheck).toMatchObject({
      ok: false,
      statusCode: null,
      reason: "DNS lookup failed",
    });
    expect(history.updateOne).toHaveBeenCalledOnce();
    expect(request).not.toHaveBeenCalled();
    expect(incidents.updateOne).not.toHaveBeenCalled();
    failDns();
    await tick();
    expect(monitor.status).toBe("down");
    expect(monitor.consecutiveFailures).toBe(2);
    expect(incidents.updateOne).toHaveBeenCalledOnce();
  });
  it("records an HTTP timeout using the stored monitor timeout", async () => {
    vi.useFakeTimers();
    const { monitor, history, incidents, tick } = await workerFixture({
      timeoutSeconds: 1,
      failureThreshold: 3,
    });
    lookup.mockResolvedValueOnce([{ address: "8.8.8.8", family: 4 }]);
    request.mockImplementationOnce(({ signal }) => {
      const connection = Object.assign(new EventEmitter(), { end: vi.fn() });
      signal.addEventListener("abort", () => connection.emit("error", signal.reason), {
        once: true,
      });
      return connection;
    });
    const pending = tick();
    await vi.advanceTimersByTimeAsync(999);
    expect(request).toHaveBeenCalledOnce();
    expect(history.updateOne).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(monitor.lastCheck).toMatchObject({
      ok: false,
      statusCode: null,
      reason: "Check timed out",
    });
    expect(history.updateOne).toHaveBeenCalledOnce();
    expect(incidents.updateOne).not.toHaveBeenCalled();
  });
  it("waits for the configured failures and closes the same incident on recovery", async () => {
    const { monitor, history, incidents, tick } = await workerFixture({
      failureThreshold: 3,
      emailAlerts: true,
    });
    for (let count = 1; count <= 3; count++) {
      returnHttp(503);
      await tick();
      expect(monitor.consecutiveFailures).toBe(count);
      expect(monitor.status).toBe(count < 3 ? "pending" : "down");
    }
    const incidentId = monitor.openIncidentId;
    expect(incidentId).toBeTruthy();
    expect(incidents.updateOne).toHaveBeenCalledOnce();
    returnHttp(503);
    await tick();
    expect(incidents.updateOne).toHaveBeenCalledOnce();
    expect(monitor.openIncidentId).toBe(incidentId);
    returnHttp(200);
    await tick();
    expect(monitor.status).toBe("up");
    expect(monitor.consecutiveFailures).toBe(0);
    expect(monitor.openIncidentId).toBeUndefined();
    expect(incidents.updateOne).toHaveBeenLastCalledWith(
      { _id: incidentId },
      { $set: { closedAt: expect.any(Date) } },
    );
    expect(history.updateOne).toHaveBeenCalledTimes(5);
    expect(queueMonitorAlert.mock.calls.map(([, event]) => event.incident?.action ?? null)).toEqual(
      [null, null, "open", null, "close"],
    );
    returnHttp(503);
    await tick();
    expect(monitor.consecutiveFailures).toBe(1);
    expect(monitor.status).toBe("up");
    expect(incidents.updateOne).toHaveBeenCalledTimes(2);
  });
  it("blocks a mixed DNS result without opening a connection", async () => {
    const { monitor, tick } = await workerFixture();
    lookup.mockResolvedValueOnce([
      { address: "8.8.8.8", family: 4 },
      { address: "10.1.2.3", family: 4 },
    ]);
    await tick();
    expect(request).not.toHaveBeenCalled();
    expect(monitor.lastCheck).toMatchObject({
      ok: false,
      reason: "Target is not a public address",
    });
  });
  it("does not record a result when the worker loses its check lease", async () => {
    const { monitor, monitors, history, incidents, tick } = await workerFixture();
    returnHttp(503);
    monitors.updateOne.mockResolvedValueOnce({ modifiedCount: 0 });
    await tick();
    expect(monitor.lastCheck).toBeUndefined();
    expect(history.updateOne).not.toHaveBeenCalled();
    expect(incidents.updateOne).not.toHaveBeenCalled();
    expect(queueMonitorAlert).not.toHaveBeenCalled();
  });
  it("replays a pending check after a database write fails without running a second check", async () => {
    const { monitor, monitors, history, incidents, run, tick } = await workerFixture({
      consecutiveFailures: 1,
      emailAlerts: true,
    });
    returnHttp(503);
    history.updateOne.mockRejectedValueOnce(new Error("Temporary database failure"));
    await expect(tick()).rejects.toThrow("Temporary database failure");
    const event = monitor.pendingCheck;
    expect(event?.incident?.action).toBe("open");
    expect(monitor.lastCheck).toMatchObject({ statusCode: 503, reason: "HTTP 503" });
    expect(queueMonitorAlert).not.toHaveBeenCalled();
    monitors.find.mockReturnValueOnce({ limit: () => [monitor] });
    await run(new AbortController().signal);
    expect(request).toHaveBeenCalledOnce();
    expect(history.updateOne).toHaveBeenLastCalledWith(
      { _id: event?._id },
      { $setOnInsert: event },
      { upsert: true },
    );
    expect(incidents.updateOne).toHaveBeenCalledOnce();
    expect(queueMonitorAlert).toHaveBeenCalledOnce();
    expect(monitor.pendingCheck).toBeUndefined();
  });
});
