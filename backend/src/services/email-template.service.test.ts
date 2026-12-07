import { describe, expect, it } from "vitest";
import { downtimeEmail, recoveryEmail } from "./email-template.service";

describe("email templates", () => {
  it("renders a down alert without allowing HTML injection", () => {
    const email = downtimeEmail({ name: "<script>alert(1)</script>", url: "https://example.com" }, "HTTP 500");
    expect(email.subject).toContain("is down");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
  });

  it("includes the incident duration in a recovery alert", () => {
    expect(recoveryEmail({ name: "API", url: "https://example.com" }, 120_000).text).toContain("2 minute(s)");
  });
});
