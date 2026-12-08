import { z } from "zod";
export const maxStatusServices = 30;
export const customStatusSlug = z
  .string()
  .trim()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and single hyphens.")
  .refine((slug) => !z.uuid().safeParse(slug).success, "This slug is reserved.");
export const publicStatusSlug = z.union([z.uuid(), customStatusSlug]);
export const statusPageInput = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    slug: customStatusSlug,
    monitorIds: z
      .array(z.uuid())
      .max(maxStatusServices)
      .refine((ids) => new Set(ids).size === ids.length, "Select each service only once."),
    published: z.boolean(),
  })
  .refine(({ published, monitorIds }) => !published || monitorIds.length > 0, {
    path: ["monitorIds"],
    message: "Select at least one service to publish.",
  });
