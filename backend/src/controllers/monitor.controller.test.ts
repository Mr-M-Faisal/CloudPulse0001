import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../app";
import { sessionCookieName } from "../config/auth";
import { Monitor } from "../models/monitor.model";
import { createAccessToken } from "../services/auth.service";

const monitorId = "65ba12f33333333333333333";

describe("monitor routes", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-signing";
    vi.restoreAllMocks();
  });

  it("does not allow unauthenticated access", async () => {
    await request(app).get("/api/v1/monitors").expect(401);
  });

  it("rejects an invalid monitor request before persistence", async () => {
    const token = createAccessToken("65ba12f33333333333333332");
    const createSpy = vi.spyOn(Monitor, "create");
    await request(app)
      .post("/api/v1/monitors")
      .set("Cookie", `${sessionCookieName}=${token}`)
      .send({ name: "Bad target", url: "ftp://example.com", checkIntervalSeconds: 300, timeoutMs: 10_000 })
      .expect(400);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("queries a monitor using both the monitor id and session owner", async () => {
    const token = createAccessToken("65ba12f33333333333333332");
    const monitor = {
      _id: { toString: () => monitorId },
      name: "Owned monitor",
      url: "https://example.com",
      checkIntervalSeconds: 300,
      timeoutMs: 10_000,
      isPaused: false,
      latestStatus: "PENDING",
      latestResponseTimeMs: null,
      lastCheckedAt: null,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
    };
    const findSpy = vi.spyOn(Monitor, "findOne").mockResolvedValue(monitor as never);

    await request(app).get(`/api/v1/monitors/${monitorId}`).set("Cookie", `${sessionCookieName}=${token}`).expect(200);
    expect(findSpy).toHaveBeenCalledWith({ _id: monitorId, owner: "65ba12f33333333333333332" });
  });
});
