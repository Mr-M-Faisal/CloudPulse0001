import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app";

describe("analytics and incident routes", () => {
  it("requires a session for monitor history", async () => {
    const response = await request(app).get("/api/v1/monitors/65ba12f33333333333333333/history").expect(401);
    expect(response.body.message).toBeDefined();
  });

  it("requires a session for incident history", async () => {
    const response = await request(app).get("/api/v1/incidents").expect(401);
    expect(response.body.message).toBeDefined();
  });

  it("requires a session for the dashboard summary", async () => {
    const response = await request(app).get("/api/v1/dashboard/summary").expect(401);
    expect(response.body.message).toBeDefined();
  });

  it("requires a session for notification settings", async () => {
    const response = await request(app).get("/api/v1/notifications/settings").expect(401);
    expect(response.body.message).toBeDefined();
  });
});
