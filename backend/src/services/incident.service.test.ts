import { beforeEach, describe, expect, it, vi } from "vitest";
import { Incident } from "../models/incident.model";
import { recordConfirmedDowntime, resolveActiveIncident } from "./incident.service";

vi.mock("./notification.service", () => ({ notifyIncidentEvent: vi.fn().mockResolvedValue(undefined) }));

describe("incident lifecycle", () => {
  const monitor = { _id: "65ba12f33333333333333331", owner: "65ba12f33333333333333332", consecutiveFailureCount: 3 };

  beforeEach(() => { vi.restoreAllMocks(); });

  it("creates one incident when confirmed downtime begins", async () => {
    vi.spyOn(Incident, "findOne").mockResolvedValue(null);
    const createSpy = vi.spyOn(Incident, "create").mockResolvedValue({} as never);
    await recordConfirmedDowntime(monitor as never, new Date("2026-01-01T00:00:00Z"), "HTTP 500");
    expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({ monitor: monitor._id, owner: monitor.owner, failureCount: 3 }));
  });

  it("increments an ongoing incident instead of duplicating it", async () => {
    vi.spyOn(Incident, "findOne").mockResolvedValue({ _id: "65ba12f33333333333333334" } as never);
    const updateSpy = vi.spyOn(Incident, "updateOne").mockResolvedValue({} as never);
    await recordConfirmedDowntime(monitor as never, new Date(), "HTTP 500");
    expect(updateSpy).toHaveBeenCalledWith({ _id: "65ba12f33333333333333334" }, { $inc: { failureCount: 1 } });
  });

  it("resolves an ongoing incident with its duration", async () => {
    vi.spyOn(Incident, "findOne").mockResolvedValue({ _id: "65ba12f33333333333333334", startedAt: new Date("2026-01-01T00:00:00Z") } as never);
    const updateSpy = vi.spyOn(Incident, "updateOne").mockResolvedValue({} as never);
    await resolveActiveIncident(monitor as never, new Date("2026-01-01T00:02:00Z"));
    expect(updateSpy).toHaveBeenCalledWith({ _id: "65ba12f33333333333333334", resolvedAt: null }, { $set: { resolvedAt: new Date("2026-01-01T00:02:00Z"), durationMs: 120_000 } });
  });
});
