// @vitest-environment node
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkTarget } from "../monitoring/check-target.server.js";
const { lookup, request } = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup }));
vi.mock("node:https", () => ({ request }));
beforeEach(() => {
  vi.useFakeTimers();
  lookup.mockReset();
  request.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});
describe("monitor timeout", () => {
  it("ends a slow DNS lookup and never requests the late result", async () => {
    lookup.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve([{ address: "8.8.8.8", family: 4 }]), 2_500);
        }),
    );
    const pending = checkTarget("https://example.test", 1);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).resolves.toMatchObject({ ok: false, reason: "Check timed out" });
    await vi.advanceTimersByTimeAsync(1_500);
    expect(request).not.toHaveBeenCalled();
  });
  it("gives the HTTP request only the time remaining after DNS", async () => {
    lookup.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve([{ address: "8.8.8.8", family: 4 }]), 1_500);
        }),
    );
    request.mockImplementation(({ signal }) => {
      const connection = Object.assign(new EventEmitter(), { end: vi.fn() });
      signal.addEventListener("abort", () => connection.emit("error", signal.reason), {
        once: true,
      });
      return connection;
    });
    const pending = checkTarget("https://example.test", 2);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(request).toHaveBeenCalledOnce();
    const signal = request.mock.calls[0]?.[0].signal;
    await vi.advanceTimersByTimeAsync(499);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal.aborted).toBe(true);
    await expect(pending).resolves.toMatchObject({
      ok: false,
      statusCode: null,
      reason: "Check timed out",
    });
  });
});
