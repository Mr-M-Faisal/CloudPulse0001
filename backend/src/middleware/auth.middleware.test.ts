import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { sessionCookieName } from "../config/auth";
import { createAccessToken } from "../services/auth.service";
import { requireAuth } from "./auth.middleware";

describe("requireAuth", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-signing";
  });

  it("rejects a request without a session cookie", async () => {
    const app = express();
    app.use(cookieParser());
    app.get("/private", requireAuth, (_request, response) => response.status(200).send());
    app.use((error: { statusCode?: number; message?: string }, _request: express.Request, response: express.Response, _next: express.NextFunction) => response.status(error.statusCode ?? 500).json({ message: error.message }));
    await request(app).get("/private").expect(401);
  });

  it("accepts a valid session cookie and exposes the user id", async () => {
    const app = express();
    app.use(cookieParser());
    app.get("/private", requireAuth, (request, response) => response.status(200).json({ id: request.user?.id }));
    app.use((error: { statusCode?: number; message?: string }, _request: express.Request, response: express.Response, _next: express.NextFunction) => response.status(error.statusCode ?? 500).json({ message: error.message }));
    const token = createAccessToken("user-123");
    await request(app).get("/private").set("Cookie", `${sessionCookieName}=${token}`).expect(200, { id: "user-123" });
  });
});
