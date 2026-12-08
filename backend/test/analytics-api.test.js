// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsApiResponse } from "../monitoring/analytics-api.server.js";
const { requireMonitorUser, getOwnedIncident, listOwnedIncidents, getMonitorOverview } = vi.hoisted(
  () => ({
    requireMonitorUser: vi.fn(),
    getOwnedIncident: vi.fn(),
    listOwnedIncidents: vi.fn(),
    getMonitorOverview: vi.fn(),
  }),
);
vi.mock("../monitoring/monitors.server.js", () => ({ requireMonitorUser }));
vi.mock("../monitoring/incidents.server.js", () => ({ getOwnedIncident, listOwnedIncidents }));
vi.mock("../monitoring/monitor-analytics.server.js", () => ({ getMonitorOverview }));
const origin = "https://cloudpulse.example.test";
const id = "d96b78cc-3963-43f1-9ce9-428a82abceea";
afterEach(() => vi.resetAllMocks());
describe("versioned analytics API", () => {
  it("requires an authenticated account before querying incident history", async () => {
    requireMonitorUser.mockRejectedValue(
      new Response("Sign in to manage monitors.", { status: 401 }),
    );
    const response = await analyticsApiResponse(
      new Request(origin + "/api/v1/incidents"),
      "incidents",
    );
    expect(response.status).toBe(401);
    expect(listOwnedIncidents).not.toHaveBeenCalled();
  });
  it("uses the authenticated owner and validated pagination", async () => {
    requireMonitorUser.mockResolvedValue({ id: "owner" });
    listOwnedIncidents.mockResolvedValue({ incidents: [], nextOffset: null });
    const response = await analyticsApiResponse(
      new Request(origin + "/api/v1/incidents?limit=5&offset=2"),
      "incidents",
    );
    expect(listOwnedIncidents).toHaveBeenCalledWith("owner", 5, 2);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ incidents: [], nextOffset: null });
  });
  it("rejects invalid pagination and malformed incident IDs", async () => {
    requireMonitorUser.mockResolvedValue({ id: "owner" });
    expect(
      (await analyticsApiResponse(new Request(origin + "/api/v1/incidents?limit=101"), "incidents"))
        .status,
    ).toBe(400);
    expect(
      (await analyticsApiResponse(new Request(origin + "/api/v1/incidents/bad"), "incident", "bad"))
        .status,
    ).toBe(400);
    expect(listOwnedIncidents).not.toHaveBeenCalled();
    expect(getOwnedIncident).not.toHaveBeenCalled();
  });
  it("preserves the owner-scoped not-found response", async () => {
    requireMonitorUser.mockResolvedValue({ id: "owner" });
    getOwnedIncident.mockRejectedValue(new Response("Incident not found.", { status: 404 }));
    const response = await analyticsApiResponse(
      new Request(origin + "/api/v1/incidents/" + id),
      "incident",
      id,
    );
    expect(getOwnedIncident).toHaveBeenCalledWith("owner", id);
    expect(response.status).toBe(404);
  });
  it("requests dashboard statistics for the authenticated owner", async () => {
    requireMonitorUser.mockResolvedValue({ id: "owner" });
    const uptimeByWindow = { last24Hours: 100, last7Days: 75, last30Days: 90 };
    getMonitorOverview.mockResolvedValue({ uptimeByWindow });
    const response = await analyticsApiResponse(
      new Request(origin + "/api/v1/dashboard/summary"),
      "overview",
    );
    expect(getMonitorOverview).toHaveBeenCalledWith("owner");
    expect(await response.json()).toEqual({ uptimeByWindow });
  });
});
