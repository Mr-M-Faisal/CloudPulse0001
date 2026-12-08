// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { publicStatusResponse, statusPagesResponse } from "../status-pages/status-pages-api.server.js";
const handlers = vi.hoisted(() => ({
  requireMonitorUser: vi.fn(),
  listStatusPages: vi.fn(),
  getStatusPage: vi.fn(),
  saveStatusPage: vi.fn(),
  deleteStatusPage: vi.fn(),
  readPublicStatus: vi.fn(),
}));
vi.mock("../status-pages/status-pages.server.js", () => handlers);
vi.mock("../monitoring/monitors.server.js", () => handlers);
const origin = "https://cloudpulse.example.test";
const id = "9fac0948-6ec7-4e01-b605-50d353deaa66";
const ownerId = "test-owner";
const settings = {
  name: "Example Services",
  slug: "example-services",
  monitorIds: [id],
  published: true,
};
function write(method, body, requestOrigin = origin) {
  vi.stubEnv("BETTER_AUTH_URL", origin);
  return new Request(origin + "/api/v1/status-pages", {
    method,
    headers: { Origin: requestOrigin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});
describe("status page API", () => {
  it("creates a page for the authenticated owner", async () => {
    handlers.requireMonitorUser.mockResolvedValue({ id: ownerId });
    handlers.saveStatusPage.mockResolvedValue({ ...settings, id });
    const response = await statusPagesResponse(write("POST", settings), "create");
    expect(response.status).toBe(201);
    expect(response.headers.get("location")).toBe("/api/v1/status-pages/" + id);
    expect(handlers.saveStatusPage).toHaveBeenCalledExactlyOnceWith(ownerId, settings, undefined);
  });
  it.each([
    { slug: id },
    { slug: "invalid--slug" },
    { ownerId: "another-owner" },
    { monitorIds: [id, id] },
    { monitorIds: [] },
  ])("rejects invalid publication settings %j", async (changes) => {
    handlers.requireMonitorUser.mockResolvedValue({ id: ownerId });
    const response = await statusPagesResponse(
      write("POST", { ...settings, ...changes }),
      "create",
    );
    expect(response.status).toBe(400);
    expect(handlers.saveStatusPage).not.toHaveBeenCalled();
  });
  it("allows an empty draft and preserves monitor order on updates", async () => {
    handlers.requireMonitorUser.mockResolvedValue({ id: ownerId });
    const draft = { ...settings, monitorIds: [], published: false };
    const updated = { ...settings, monitorIds: ["6cdcc970-ed9f-4b93-9c4e-791c2cfa0b1a", id] };
    expect((await statusPagesResponse(write("PUT", draft), "update", id)).status).toBe(200);
    expect((await statusPagesResponse(write("PUT", updated), "update", id)).status).toBe(200);
    expect(handlers.saveStatusPage).toHaveBeenNthCalledWith(1, ownerId, draft, id);
    expect(handlers.saveStatusPage).toHaveBeenNthCalledWith(2, ownerId, updated, id);
  });
  it("rejects cross-origin writes before checking the session", async () => {
    expect(
      (await statusPagesResponse(write("DELETE", {}, "https://another.example.test"), "delete", id))
        .status,
    ).toBe(403);
    expect(handlers.requireMonitorUser).not.toHaveBeenCalled();
  });
  it("serves public status data without a session and disables caching", async () => {
    const page = { name: "Example Services", services: [], incidents: [] };
    handlers.readPublicStatus.mockResolvedValue(page);
    const response = await publicStatusResponse(settings.slug);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ page });
    expect(handlers.requireMonitorUser).not.toHaveBeenCalled();
  });
  it("uses the same response for invalid and unavailable slugs", async () => {
    handlers.readPublicStatus.mockResolvedValue(null);
    const invalid = await publicStatusResponse("invalid_slug");
    const missing = await publicStatusResponse("draft-page");
    expect(invalid.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual(await invalid.json());
    expect(handlers.readPublicStatus).toHaveBeenCalledExactlyOnceWith("draft-page");
  });
});
