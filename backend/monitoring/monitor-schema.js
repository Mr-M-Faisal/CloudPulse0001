import { z } from "zod";
export const monitorIntervals = [1, 5, 15];
export const defaultMonitorInterval = 5;
export const defaultMonitorTimeout = 8;
export const minMonitorTimeout = 1;
export const maxMonitorTimeout = 30;
export const defaultFailureThreshold = 2;
export const minFailureThreshold = 2;
export const maxFailureThreshold = 10;
const monitorSettings = z.strictObject({
  name: z.string().trim().min(1, "Add a name for this monitor.").max(120),
  url: z
    .string()
    .trim()
    .max(2048)
    .refine((value) => {
      if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password && !url.port;
    }, "Enter a full HTTP or HTTPS address on its standard port, without credentials."),
  emailAlerts: z.boolean(),
  intervalMinutes: z.literal(monitorIntervals),
  timeoutSeconds: z.number().int().min(minMonitorTimeout).max(maxMonitorTimeout),
  failureThreshold: z.number().int().min(minFailureThreshold).max(maxFailureThreshold),
});
export const monitorInputSchema = monitorSettings.extend({
  emailAlerts: monitorSettings.shape.emailAlerts.default(false),
  intervalMinutes: monitorSettings.shape.intervalMinutes.default(defaultMonitorInterval),
  timeoutSeconds: monitorSettings.shape.timeoutSeconds.default(defaultMonitorTimeout),
  failureThreshold: monitorSettings.shape.failureThreshold.default(defaultFailureThreshold),
});
export const monitorPatchSchema = monitorSettings
  .partial()
  .refine((settings) => Object.keys(settings).length > 0, "Supply at least one monitor setting.");
