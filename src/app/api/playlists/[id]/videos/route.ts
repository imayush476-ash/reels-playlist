import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { createVideoSchema } from "@/lib/validation";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const playlist = await prisma.playlist.findUnique({ where: { id: params.id } });
  if (!playlist || playlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = createVideoSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { title, description, url, platform, publishedAt } = parsed.data;

  const maxPosition = await prisma.video.aggregate({
    where: { playlistId: playlist.id },
    _max: { position: true },
  });

  const video = await prisma.video.create({
    data: {
      playlistId: playlist.id,
      title,
      description: description || null,
      url,
      platform,
      publishedAt: publishedAt ?? new Date(),
      position: (maxPosition._max.position ?? -1) + 1,
      source: "MANUAL",
    },
  });

  await prisma.playlist.update({ where: { id: playlist.id }, data: { updatedAt: new Date() } });

  return NextResponse.json({ video }, { status: 201 });
}
