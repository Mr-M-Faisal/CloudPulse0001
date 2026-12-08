// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notificationSettingsResponse } from "../notifications/notification-settings-api.server.js";
const mocks = vi.hoisted(() => ({
  requireMonitorUser: vi.fn(),
  getMongoDatabase: vi.fn(),
  smtpConfigured: vi.fn(),
  collection: vi.fn(),
}));
vi.mock("../monitoring/monitors.server.js", () => ({ requireMonitorUser: mocks.requireMonitorUser }));
vi.mock("../db/mongodb.server.js", () => ({ getMongoDatabase: mocks.getMongoDatabase }));
vi.mock("../notifications/mail.server.js", () => ({ smtpConfigured: mocks.smtpConfigured }));
const origin = "https://cloudpulse.example.test";
const url = origin + "/api/v1/notifications/settings";
const owner = { id: "owner", email: "owner@example.test", emailVerified: true };
const findOne = vi.fn();
const updateOne = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", origin);
  mocks.requireMonitorUser.mockResolvedValue(owner);
  mocks.getMongoDatabase.mockResolvedValue({ collection: mocks.collection });
  mocks.collection.mockReturnValue({ findOne, updateOne });
  mocks.smtpConfigured.mockReturnValue(true);
});
afterEach(() => vi.unstubAllEnvs());
function patch(settings, requestOrigin = origin) {
  return new Request(url, {
    method: "PATCH",
    headers: { origin: requestOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
}
describe("notification settings API", () => {
  it("defaults existing accounts to enabled and exposes only delivery metadata", async () => {
    findOne.mockResolvedValue(null);
    const response = await notificationSettingsResponse(new Request(url));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      settings: {
        email: owner.email,
        emailVerified: true,
        emailConfigured: true,
        emailEnabled: true,
      },
    });
    expect(findOne).toHaveBeenCalledWith({ _id: owner.id });
  });
  it("updates only the signed-in owner's preference", async () => {
    const response = await notificationSettingsResponse(patch({ emailEnabled: false }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ settings: { emailEnabled: false } });
    expect(updateOne).toHaveBeenCalledExactlyOnceWith(
      { _id: owner.id },
      { $set: { emailEnabled: false } },
      { upsert: true },
    );
  });
  it("requires a session and refuses cross-origin or extra fields", async () => {
    expect(
      (
        await notificationSettingsResponse(
          patch({ emailEnabled: false }, "https://other.example.test"),
        )
      ).status,
    ).toBe(403);
    expect(mocks.requireMonitorUser).not.toHaveBeenCalled();
    expect(
      (await notificationSettingsResponse(patch({ emailEnabled: false, ownerId: "other" }))).status,
    ).toBe(400);
    mocks.requireMonitorUser.mockRejectedValueOnce(new Response("Sign in.", { status: 401 }));
    expect((await notificationSettingsResponse(new Request(url))).status).toBe(401);
    expect(updateOne).not.toHaveBeenCalled();
  });
});
