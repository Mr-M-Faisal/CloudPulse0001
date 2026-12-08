import { z } from "zod";
import { readJson, requireSameOrigin } from "../lib/api-request.js";
import { smtpConfigured } from "./mail.server.js";
import { getMongoDatabase } from "../db/mongodb.server.js";
import { requireMonitorUser } from "../monitoring/monitors.server.js";
import { accountEmailEnabled, saveAccountEmailPreference } from "./notification-settings.server.js";
const input = z.strictObject({ emailEnabled: z.boolean() });
const headers = { "Cache-Control": "no-store" };
export async function notificationSettingsResponse(request) {
  try {
    if (request.method === "PATCH") requireSameOrigin(request);
    const user = await requireMonitorUser(request.headers);
    const update = request.method === "PATCH" ? input.parse(await readJson(request)) : null;
    const db = await getMongoDatabase();
    if (update) await saveAccountEmailPreference(db, user.id, update.emailEnabled);
    const settings = {
      email: user.email,
      emailVerified: user.emailVerified,
      emailConfigured: smtpConfigured(),
      emailEnabled: update?.emailEnabled ?? (await accountEmailEnabled(db, user.id)),
    };
    return Response.json({ settings }, { headers });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { message: "Email alerts must be enabled or disabled." },
        { status: 400, headers },
      );
    }
    if (error instanceof Response && error.status < 500) {
      return Response.json({ message: await error.text() }, { status: error.status, headers });
    }
    console.error("Notification settings failed.", error instanceof Error ? error.name : "Error");
    return Response.json(
      { message: "Notification settings are unavailable." },
      {
        status: error instanceof Response ? error.status : 500,
        headers,
      },
    );
  }
}
