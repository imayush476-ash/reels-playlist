import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { enqueueTagScan } from "@/lib/queue";

const bodySchema = z.object({ enabled: z.boolean() });

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const playlist = await prisma.playlist.findUnique({ where: { id: params.id } });
  if (!playlist || playlist.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.enabled && !playlist.trackingTag) {
    return NextResponse.json({ error: "Add a tracking tag to this playlist before enabling auto-upload" }, { status: 400 });
  }

  const updated = await prisma.playlist.update({
    where: { id: playlist.id },
    data: { autoUploadEnabled: parsed.data.enabled },
  });

  if (parsed.data.enabled) {
    await enqueueTagScan(playlist.id);
  }

  return NextResponse.json({ playlist: updated });
}
