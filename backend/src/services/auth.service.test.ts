import { describe, expect, it, beforeEach } from "vitest";
import { createAccessToken, hashPassword, verifyAccessToken, verifyPassword } from "./auth.service";

describe("authentication service", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-jwt-signing";
    process.env.JWT_EXPIRES_IN = "1h";
  });

  it("hashes passwords without retaining the plaintext value", async () => {
    const passwordHash = await hashPassword("a secure test password");
    expect(passwordHash).not.toBe("a secure test password");
    await expect(verifyPassword("a secure test password", passwordHash)).resolves.toBe(true);
    await expect(verifyPassword("incorrect password", passwordHash)).resolves.toBe(false);
  });

  it("creates a token that identifies the authenticated user", () => {
    const token = createAccessToken("user-123");
    expect(verifyAccessToken(token).sub).toBe("user-123");
  });
});
