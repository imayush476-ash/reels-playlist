import { z } from "zod";

export const createPlaylistSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  trackingTag: z
    .string()
    .trim()
    .max(50)
    .regex(/^[a-zA-Z0-9_]*$/, "Tag can only contain letters, numbers, and underscores")
    .optional()
    .or(z.literal("")),
});

export const updatePlaylistSchema = createPlaylistSchema.partial().extend({
  sortMode: z.enum(["DATE_DESC", "DATE_ASC", "MANUAL"]).optional(),
  autoUploadEnabled: z.boolean().optional(),
});

export const createVideoSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  url: z.string().trim().url("Enter a valid Instagram or YouTube link"),
  platform: z.enum(["YOUTUBE", "INSTAGRAM"]),
  publishedAt: z.coerce.date().optional(),
});

export const updateVideoSchema = createVideoSchema.partial();

export const reorderVideosSchema = z.object({
  order: z.array(z.string().min(1)).min(1),
});

export function detectPlatformFromUrl(url: string): "YOUTUBE" | "INSTAGRAM" | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "YOUTUBE";
    if (host.includes("instagram.com")) return "INSTAGRAM";
  } catch {
    return null;
  }
  return null;
}
