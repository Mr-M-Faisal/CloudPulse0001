import { z } from "zod";

export const monitorInputSchema = z.object({
  name: z.string().trim().min(1, "Add a name for this monitor."),
  url: z
    .string()
    .trim()
    .url("Enter a full website or API address.")
    .refine((value) => {
      const protocol = new URL(value).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "Use an HTTP or HTTPS address."),
});

export type MonitorInput = z.infer<typeof monitorInputSchema>;