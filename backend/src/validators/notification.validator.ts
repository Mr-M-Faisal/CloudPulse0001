import { z } from "zod";

export const updateNotificationPreferenceSchema = z.object({
  emailAlertsEnabled: z.boolean().optional(),
  downtimeAlertsEnabled: z.boolean().optional(),
  recoveryAlertsEnabled: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one notification preference.");
