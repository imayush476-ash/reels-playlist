import { Worker, type Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { generateVideoMetadata } from "@/lib/ai";
import type { AiMetadataJobData } from "@/lib/queue";

const connection = { url: process.env.REDIS_URL ?? "redis://localhost:6379" };

// Drafts a title + description for an auto-discovered video by sampling the
// other videos already in its playlist, matching their tone and any
// recurring naming pattern.
async function processAiMetadata(job: Job<AiMetadataJobData>) {
  const video = await prisma.video.findUnique({ where: { id: job.data.videoId } });
  if (!video) return;

  const [playlist, otherVideos] = await Promise.all([
    prisma.playlist.findUnique({ where: { id: video.playlistId } }),
    prisma.video.findMany({
      where: { playlistId: video.playlistId, id: { not: video.id } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { title: true, description: true },
    }),
  ]);
  if (!playlist) return;

  const metadata = await generateVideoMetadata({
    playlistName: playlist.name,
    playlistDescription: playlist.description,
    existingVideos: otherVideos,
    sourceUrl: video.url,
    platform: video.platform,
  });

  await prisma.video.update({
    where: { id: video.id },
    data: { title: metadata.title, description: metadata.description, aiGenerated: true },
  });
}

export function startAiMetadataWorker() {
  return new Worker<AiMetadataJobData>("ai-metadata", processAiMetadata, { connection, concurrency: 5 });
}
