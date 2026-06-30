import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { generateVideoMetadata } from "@/lib/ai";

const bodySchema = z.object({
  playlistId: z.string().min(1),
  url: z.string().url(),
  platform: z.enum(["YOUTUBE", "INSTAGRAM"]),
});

// Drafts a title + description for a video the user is about to add, based
// on the titles/descriptions of videos already in the playlist. Also used
// internally by the tag-scan worker for auto-discovered videos.
export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const playlist = await prisma.playlist.findUnique({
    where: { id: parsed.data.playlistId },
    include: { videos: { orderBy: { createdAt: "desc" }, take: 10, select: { title: true, description: true } } },
  });

  if (!playlist || playlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const metadata = await generateVideoMetadata({
    playlistName: playlist.name,
    playlistDescription: playlist.description,
    existingVideos: playlist.videos,
    sourceUrl: parsed.data.url,
    platform: parsed.data.platform,
  });

  return NextResponse.json(metadata);
}
