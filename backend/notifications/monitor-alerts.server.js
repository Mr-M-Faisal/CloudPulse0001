import { ObjectId } from "mongodb";
import { sendMail, smtpConfigured } from "./mail.server.js";
import { accountEmailEnabled } from "./notification-settings.server.js";
export async function queueMonitorAlert(db, event) {
  if (!event.emailAlerts || !event.incident) return;
  const alert = {
    _id: event.incident.id + "-" + event.incident.action,
    monitorId: event.monitorId,
    ownerId: event.ownerId,
    action: event.incident.action,
    createdAt: event.checkedAt,
    dueAt: event.checkedAt,
    status: "queued",
    attempts: 0,
  };
  await db
    .collection("monitorAlerts")
    .updateOne({ _id: alert._id }, { $setOnInsert: alert }, { upsert: true });
}
export async function deliverMonitorAlerts(db) {
  if (!smtpConfigured()) return;
  const alerts = db.collection("monitorAlerts");
  for (let index = 0; index < 5; index++) {
    const now = new Date();
    const leaseId = crypto.randomUUID();
    const alert = await alerts.findOneAndUpdate(
      {
        status: "queued",
        dueAt: { $lte: now },
        $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: now } }],
      },
      { $set: { leaseId, leaseUntil: new Date(now.getTime() + 120_000) }, $inc: { attempts: 1 } },
      { sort: { dueAt: 1 }, returnDocument: "after" },
    );
    if (!alert) return;
    let status = "skipped";
    let dueAt = alert.dueAt;
    try {
      const monitor = await db
        .collection("monitors")
        .findOne({
          _id: alert.monitorId,
          ownerId: alert.ownerId,
          paused: { $ne: true },
          emailAlerts: true,
        });
      const account = ObjectId.isValid(alert.ownerId)
        ? await db
            .collection("user")
            .findOne({ _id: new ObjectId(alert.ownerId), emailVerified: true })
        : null;
      if (monitor && account && (await accountEmailEnabled(db, alert.ownerId))) {
        const state = alert.action === "open" ? "Outage confirmed" : "Service recovered";
        await sendMail({
          to: account.email,
          subject: "CloudPulse: " + state + " · " + monitor.name.replace(/[\r\n]/g, " "),
          text: state + "\n\nMonitor: " + monitor.name + "\nTime: " + alert.createdAt.toISOString(),
          messageId: "<" + alert._id + "@cloudpulse.local>",
        });
        status = "sent";
      }
    } catch {
      status = alert.attempts >= 5 ? "failed" : "queued";
      dueAt = new Date(Date.now() + 60_000 * 2 ** (alert.attempts - 1));
    }
    await alerts.updateOne(
      { _id: alert._id, leaseId },
      { $set: { status, dueAt }, $unset: { leaseId: "", leaseUntil: "" } },
    );
  }
}
