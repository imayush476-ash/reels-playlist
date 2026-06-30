import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { updateVideoSchema } from "@/lib/validation";

async function loadOwnedVideo(videoId: string, userId: string) {
  const video = await prisma.video.findUnique({ where: { id: videoId }, include: { playlist: true } });
  if (!video || video.playlist.userId !== userId) return null;
  return video;
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await loadOwnedVideo(params.id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = updateVideoSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { title, description, url, platform, publishedAt } = parsed.data;

  const video = await prisma.video.update({
    where: { id: existing.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
      ...(url !== undefined ? { url } : {}),
      ...(platform !== undefined ? { platform } : {}),
      ...(publishedAt !== undefined ? { publishedAt } : {}),
    },
  });

  return NextResponse.json({ video });
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await loadOwnedVideo(params.id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.video.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
