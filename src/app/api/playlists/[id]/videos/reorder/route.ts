import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { reorderVideosSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const playlist = await prisma.playlist.findUnique({ where: { id: params.id } });
  if (!playlist || playlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = reorderVideosSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const videos = await prisma.video.findMany({ where: { playlistId: playlist.id }, select: { id: true } });
  const validIds = new Set(videos.map((v) => v.id));
  if (parsed.data.order.some((id) => !validIds.has(id)) || parsed.data.order.length !== videos.length) {
    return NextResponse.json({ error: "Order must include every video in the playlist exactly once" }, { status: 400 });
  }

  await prisma.$transaction([
    ...parsed.data.order.map((id, index) => prisma.video.update({ where: { id }, data: { position: index } })),
    prisma.playlist.update({ where: { id: playlist.id }, data: { sortMode: "MANUAL" } }),
  ]);

  return NextResponse.json({ ok: true });
}
