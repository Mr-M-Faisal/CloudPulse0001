import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";
import { type IncidentDocument } from "../models/incident.model";
import { NotificationDelivery } from "../models/notification-delivery.model";
import { NotificationPreference } from "../models/notification-preference.model";
import { User } from "../models/user.model";
import { downtimeEmail, recoveryEmail, type AlertEmail } from "./email-template.service";

type NotificationEvent = "DOWN" | "RECOVERY";
type MonitorAlertTarget = { _id: { toString(): string }; owner: { toString(): string }; name: string; url: string };

function provider(): "console" | "ses" { return process.env.NOTIFICATION_PROVIDER === "ses" ? "ses" : "console"; }

async function deliverEmail(recipient: string, email: AlertEmail): Promise<{ providerMessageId: string | null }> {
  if (provider() === "console") { console.info(`[CloudPulse alert preview] to=${recipient} subject=${email.subject}`); return { providerMessageId: null }; }
  const from = process.env.SES_FROM_EMAIL;
  const region = process.env.SES_REGION;
  if (!from || !region) throw new Error("SES_FROM_EMAIL and SES_REGION are required when NOTIFICATION_PROVIDER=ses.");
  const client = new SESClient({ region });
  const result = await client.send(new SendEmailCommand({ Source: from, Destination: { ToAddresses: [recipient] }, Message: { Subject: { Data: email.subject, Charset: "UTF-8" }, Body: { Text: { Data: email.text, Charset: "UTF-8" }, Html: { Data: email.html, Charset: "UTF-8" } } } }));
  return { providerMessageId: result.MessageId ?? null };
}

export async function notifyIncidentEvent(incident: IncidentDocument, monitor: MonitorAlertTarget, event: NotificationEvent, errorMessage: string | null = null): Promise<void> {
  const [preferences, user] = await Promise.all([NotificationPreference.findOne({ owner: monitor.owner }), User.findById(monitor.owner).select("email")]);
  if (!preferences?.emailAlertsEnabled || (event === "DOWN" && !preferences.downtimeAlertsEnabled) || (event === "RECOVERY" && !preferences.recoveryAlertsEnabled) || !user) return;
  let delivery;
  try { delivery = await NotificationDelivery.create({ incident: incident._id, owner: monitor.owner, eventType: event, provider: provider(), recipient: user.email }); }
  catch (error: unknown) { if (typeof error === "object" && error && "code" in error && error.code === 11000) return; throw error; }
  const email = event === "DOWN" ? downtimeEmail(monitor, errorMessage) : recoveryEmail(monitor, incident.durationMs ?? null);
  try { const result = await deliverEmail(user.email, email); await NotificationDelivery.updateOne({ _id: delivery._id }, { $set: { status: "SENT", sentAt: new Date(), providerMessageId: result.providerMessageId } }); }
  catch (error) { const message = error instanceof Error ? error.message.slice(0, 500) : "Notification delivery failed."; console.error("CloudPulse notification failed", error); await NotificationDelivery.updateOne({ _id: delivery._id }, { $set: { status: "FAILED", errorMessage: message } }); }
}
