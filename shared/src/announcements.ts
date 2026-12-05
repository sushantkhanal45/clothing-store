
import { z } from "zod";
import { optionalLinkSchema } from "./links.js";

export const announcementSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    text: z.string().trim().min(1).max(300),
    href: optionalLinkSchema.optional(),
    enabled: z.boolean(),
  })
  .strict();

export const announcementsSchema = z
  .array(announcementSchema)
  .max(20)
  .refine(
    (announcements) =>
      new Set(announcements.map((announcement) => announcement.id)).size ===
      announcements.length,
    "Announcement IDs must be unique",
  );

export type CustomAnnouncement = z.infer<typeof announcementSchema>;
