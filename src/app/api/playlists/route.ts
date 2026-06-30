import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { createPlaylistSchema } from "@/lib/validation";

export async function GET() {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const playlists = await prisma.playlist.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { videos: true } },
      videos: { orderBy: { publishedAt: "desc" }, take: 1, select: { thumbnailUrl: true } },
    },
  });

  return NextResponse.json({ playlists });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = createPlaylistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, description, trackingTag } = parsed.data;
  const cleanTag = trackingTag ? trackingTag.replace(/^#/, "") : undefined;

  if (cleanTag) {
    const existing = await prisma.playlist.findUnique({
      where: { userId_trackingTag: { userId: session.user.id, trackingTag: cleanTag } },
    });
    if (existing) {
      return NextResponse.json({ error: { fieldErrors: { trackingTag: ["You already use this tag on another playlist"] } } }, { status: 400 });
    }
  }

  const playlist = await prisma.playlist.create({
    data: {
      userId: session.user.id,
      name,
      description: description || null,
      trackingTag: cleanTag || null,
    },
  });

  return NextResponse.json({ playlist }, { status: 201 });
}
