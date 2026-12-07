import { describe, expect, it } from "vitest";
import { updateNotificationPreferenceSchema } from "./notification.validator";

describe("notification preference validation", () => {
  it("accepts explicit boolean preferences", () => {
    expect(updateNotificationPreferenceSchema.parse({ emailAlertsEnabled: true, downtimeAlertsEnabled: false })).toEqual({ emailAlertsEnabled: true, downtimeAlertsEnabled: false });
  });

  it("rejects an empty update", () => {
    expect(() => updateNotificationPreferenceSchema.parse({})).toThrow();
  });
});
