import { type NextFunction, type Request, type Response } from "express";
import { NotificationPreference } from "../models/notification-preference.model";
import { updateNotificationPreferenceSchema } from "../validators/notification.validator";

function preferenceResponse(preference: { emailAlertsEnabled: boolean; downtimeAlertsEnabled: boolean; recoveryAlertsEnabled: boolean }) { return { emailAlertsEnabled: preference.emailAlertsEnabled, downtimeAlertsEnabled: preference.downtimeAlertsEnabled, recoveryAlertsEnabled: preference.recoveryAlertsEnabled }; }

export async function getNotificationSettings(request: Request, response: Response, next: NextFunction): Promise<void> {
  try { const preference = await NotificationPreference.findOneAndUpdate({ owner: request.user?.id }, { $setOnInsert: { owner: request.user?.id } }, { new: true, upsert: true, setDefaultsOnInsert: true }); response.status(200).json({ settings: preferenceResponse(preference) }); } catch (error) { next(error); }
}

export async function updateNotificationSettings(request: Request, response: Response, next: NextFunction): Promise<void> {
  try { const data = updateNotificationPreferenceSchema.parse(request.body); const preference = await NotificationPreference.findOneAndUpdate({ owner: request.user?.id }, { $set: data, $setOnInsert: { owner: request.user?.id } }, { new: true, upsert: true, setDefaultsOnInsert: true }); response.status(200).json({ settings: preferenceResponse(preference) }); } catch (error) { next(error); }
}
