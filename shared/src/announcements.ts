
import { z } from "zod";

export const announcementSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    text: z.string().trim().min(1).max(300),
    href: z.string().trim().max(2048).optional(),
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
