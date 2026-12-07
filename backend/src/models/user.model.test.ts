import { describe, expect, it } from "vitest";
import { User } from "./user.model";

describe("User model", () => {
  it("normalizes email before persistence", async () => {
    const user = new User({ name: "Cloud User", email: "USER@EXAMPLE.COM", passwordHash: "hashed-password" });
    await user.validate();
    expect(user.email).toBe("user@example.com");
  });
});
