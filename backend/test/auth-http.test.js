// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleAuthHttp } from "../auth/auth.server.js";
const { handler } = vi.hoisted(() => ({ handler: vi.fn() }));
vi.mock("better-auth", () => ({ betterAuth: () => ({ handler }) }));
vi.mock("@better-auth/mongo-adapter", () => ({ mongodbAdapter: vi.fn() }));
vi.mock("../notifications/mail.server.js", () => ({ smtpConfigured: () => false }));
vi.mock("../db/mongodb.server.js", () => ({
  getMongoDatabase: async () => ({
    collection: () => ({ createIndex: async () => "fixture-index" }),
  }),
}));
beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_URL", "https://cloudpulse.example.test");
  vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-used-only-in-the-test-fixture");
  vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1:27017");
  handler.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
});
afterEach(() => vi.unstubAllEnvs());
describe("auth request forwarding", () => {
  it.each([undefined, "127.0.0.1"])(
    "sets the rate limit address from the connection (%s)",
    async (address) => {
      const clientAddressHeader = "x-cloudpulse-client-address";
      const original = new Request("https://cloudpulse.example.test/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", [clientAddressHeader]: "192.0.2.1" },
        body: JSON.stringify({ email: "test@example.test" }),
      });
      // The server adapter implements the public Fetch API without undici's internal state.
      const adapted = Object.create(Request.prototype, {
        url: { value: original.url },
        method: { value: original.method },
        headers: { value: original.headers },
        body: { value: original.body },
      });
      expect((await handleAuthHttp(adapted, address)).status).toBe(204);
      const forwarded = handler.mock.calls[0]?.[0];
      expect(forwarded.headers.get(clientAddressHeader)).toBe(address ?? null);
      expect(forwarded.method).toBe("POST");
      expect(await forwarded.json()).toEqual({ email: "test@example.test" });
      expect(original.headers.get(clientAddressHeader)).toBe("192.0.2.1");
    },
  );
});
