import { z } from "zod";

function isMonitorUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

const monitorFields = {
  name: z.string().trim().min(2).max(100),
  url: z.string().trim().max(2048).refine(isMonitorUrl, "URL must be an HTTP or HTTPS address without embedded credentials."),
  checkIntervalSeconds: z.number().int().min(60).max(86_400),
  timeoutMs: z.number().int().min(1_000).max(30_000),
};

export const createMonitorSchema = z.object(monitorFields);
export const updateMonitorSchema = z.object(monitorFields).partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");
export const monitorIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Monitor ID is invalid.");
