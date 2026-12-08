// @vitest-environment node
import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendMail, smtpConfigured } from "../notifications/mail.server.js";
import { deliverMonitorAlerts, queueMonitorAlert } from "../notifications/monitor-alerts.server.js";
vi.mock("../notifications/mail.server.js", () => ({
  sendMail: vi.fn(),
  smtpConfigured: vi.fn(),
}));
const leaseId = "12345678-1234-4000-8000-123456789abc";
const now = new Date("2025-07-01T12:00:00Z");
const ownerId = new ObjectId();
const event = {
  _id: "check",
  monitorId: "monitor",
  ownerId: ownerId.toHexString(),
  emailAlerts: true,
  checkedAt: now,
  responseMs: 20,
  ok: false,
  statusCode: 503,
  reason: "HTTP 503",
  incident: { id: "incident", action: "open" },
};
function fixture() {
  const monitors = { findOne: vi.fn().mockResolvedValue({ name: "Website" }) };
  const users = { findOne: vi.fn().mockResolvedValue({ email: "owner@example.test" }) };
  const alerts = {
    findOneAndUpdate: vi.fn().mockResolvedValue(null),
    updateOne: vi.fn().mockResolvedValue({}),
  };
  const notificationSettings = { findOne: vi.fn().mockResolvedValue(null) };
  const collections = { monitors, user: users, monitorAlerts: alerts, notificationSettings };
  const db = {
    collection: (name) => collections[name],
  };
  return { db, monitors, users, alerts, notificationSettings };
}
function claimedAlert(action, attempts = 1) {
  return {
    _id: "incident-" + action,
    action,
    monitorId: event.monitorId,
    ownerId: event.ownerId,
    createdAt: now,
    dueAt: now,
    attempts,
    leaseId,
  };
}
describe("monitor email alerts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(crypto, "randomUUID").mockReturnValue(leaseId);
    vi.mocked(smtpConfigured).mockReturnValue(true);
    vi.mocked(sendMail).mockResolvedValue(undefined);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it("queues opted-in incident transitions using their stable delivery IDs", async () => {
    const { db, alerts } = fixture();
    await queueMonitorAlert(db, { ...event, incident: null });
    await queueMonitorAlert(db, { ...event, emailAlerts: false });
    expect(alerts.updateOne).not.toHaveBeenCalled();
    await queueMonitorAlert(db, event);
    await queueMonitorAlert(db, { ...event, incident: { id: "incident", action: "close" } });
    for (const action of ["open", "close"]) {
      const id = "incident-" + action;
      expect(alerts.updateOne).toHaveBeenCalledWith(
        { _id: id },
        {
          $setOnInsert: expect.objectContaining({ _id: id, action, status: "queued", attempts: 0 }),
        },
        { upsert: true },
      );
    }
  });
  it.each([
    ["open", "Outage confirmed"],
    ["close", "Service recovered"],
  ])("sends the %s alert to the verified owner and marks it sent", async (action, state) => {
    const { db, alerts, monitors, users } = fixture();
    const alert = claimedAlert(action);
    alerts.findOneAndUpdate.mockResolvedValueOnce(alert);
    await deliverMonitorAlerts(db);
    expect(monitors.findOne).toHaveBeenCalledWith({
      _id: event.monitorId,
      ownerId: event.ownerId,
      paused: { $ne: true },
      emailAlerts: true,
    });
    expect(users.findOne).toHaveBeenCalledWith({ _id: ownerId, emailVerified: true });
    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      to: "owner@example.test",
      subject: "CloudPulse: " + state + " · Website",
      text: state + "\n\nMonitor: Website\nTime: " + now.toISOString(),
      messageId: "<" + alert._id + "@cloudpulse.local>",
    });
    expect(alerts.updateOne).toHaveBeenCalledExactlyOnceWith(
      { _id: alert._id, leaseId },
      { $set: { status: "sent", dueAt: now }, $unset: { leaseId: "", leaseUntil: "" } },
    );
  });
  it("leaves the queue alone when SMTP is unavailable", async () => {
    const { db, alerts } = fixture();
    vi.mocked(smtpConfigured).mockReturnValue(false);
    await deliverMonitorAlerts(db);
    expect(alerts.findOneAndUpdate).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
  it.each(["monitors", "users"])("skips delivery when %s no longer match", async (collection) => {
    const collections = fixture();
    const alert = claimedAlert("open");
    collections[collection].findOne.mockResolvedValueOnce(null);
    collections.alerts.findOneAndUpdate.mockResolvedValueOnce(alert);
    await deliverMonitorAlerts(collections.db);
    expect(sendMail).not.toHaveBeenCalled();
    expect(collections.alerts.updateOne).toHaveBeenCalledWith(
      { _id: alert._id, leaseId },
      expect.objectContaining({ $set: { status: "skipped", dueAt: now } }),
    );
  });
  it("skips an opted-in monitor when the account pauses all email", async () => {
    const { db, alerts, notificationSettings } = fixture();
    const alert = claimedAlert("open");
    alerts.findOneAndUpdate.mockResolvedValueOnce(alert);
    notificationSettings.findOne.mockResolvedValueOnce({ emailEnabled: false });
    await deliverMonitorAlerts(db);
    expect(sendMail).not.toHaveBeenCalled();
    expect(alerts.updateOne).toHaveBeenCalledExactlyOnceWith(
      { _id: alert._id, leaseId },
      expect.objectContaining({ $set: { status: "skipped", dueAt: now } }),
    );
  });
  it.each([
    [1, "queued"],
    [5, "failed"],
  ])("handles SMTP failure on attempt %i", async (attempts, status) => {
    const { db, alerts } = fixture();
    const alert = claimedAlert("open", attempts);
    alerts.findOneAndUpdate.mockResolvedValueOnce(alert);
    vi.mocked(sendMail).mockRejectedValueOnce(new Error("SMTP temporarily unavailable"));
    await deliverMonitorAlerts(db);
    expect(alerts.updateOne).toHaveBeenCalledExactlyOnceWith(
      { _id: alert._id, leaseId },
      {
        $set: { status, dueAt: new Date(now.getTime() + 60_000 * 2 ** (attempts - 1)) },
        $unset: { leaseId: "", leaseUntil: "" },
      },
    );
  });
});
