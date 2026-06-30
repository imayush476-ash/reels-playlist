import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { updatePlaylistSchema } from "@/lib/validation";

async function loadOwnedPlaylist(playlistId: string, userId: string) {
  const playlist = await prisma.playlist.findUnique({ where: { id: playlistId } });
  if (!playlist || playlist.userId !== userId) return null;
  return playlist;
}

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const playlist = await prisma.playlist.findUnique({
    where: { id: params.id },
    include: { videos: true },
  });

  if (!playlist || playlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const videos = [...playlist.videos].sort((a, b) => {
    if (playlist.sortMode === "MANUAL") return a.position - b.position;
    const aTime = (a.publishedAt ?? a.createdAt).getTime();
    const bTime = (b.publishedAt ?? b.createdAt).getTime();
    return playlist.sortMode === "DATE_ASC" ? aTime - bTime : bTime - aTime;
  });

  return NextResponse.json({ playlist: { ...playlist, videos } });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await loadOwnedPlaylist(params.id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const parsed = updatePlaylistSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { name, description, trackingTag, sortMode, autoUploadEnabled } = parsed.data;
  const cleanTag = trackingTag !== undefined ? trackingTag.replace(/^#/, "") || null : undefined;

  if (cleanTag && cleanTag !== existing.trackingTag) {
    const clash = await prisma.playlist.findUnique({
      where: { userId_trackingTag: { userId: session.user.id, trackingTag: cleanTag } },
    });
    if (clash && clash.id !== existing.id) {
      return NextResponse.json({ error: { fieldErrors: { trackingTag: ["You already use this tag on another playlist"] } } }, { status: 400 });
    }
  }

  const playlist = await prisma.playlist.update({
    where: { id: existing.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
      ...(cleanTag !== undefined ? { trackingTag: cleanTag, autoUploadEnabled: cleanTag ? existing.autoUploadEnabled : false } : {}),
      ...(sortMode !== undefined ? { sortMode } : {}),
      ...(autoUploadEnabled !== undefined ? { autoUploadEnabled } : {}),
    },
  });

  return NextResponse.json({ playlist });
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await loadOwnedPlaylist(params.id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.playlist.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
