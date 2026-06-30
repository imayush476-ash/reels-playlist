import { Worker, type Job } from "bullmq";
import type { SocialConnection } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { getSocialProvider } from "@/lib/social";
import type { SocialProvider } from "@/lib/social/types";
import { enqueueAiMetadata, type TagScanJobData } from "@/lib/queue";

const connection = { url: process.env.REDIS_URL ?? "redis://localhost:6379" };

async function getValidAccessToken(socialConnection: SocialConnection, provider: SocialProvider): Promise<string> {
  const isExpiringSoon = socialConnection.tokenExpiresAt && socialConnection.tokenExpiresAt.getTime() < Date.now() + 60_000;

  if (!isExpiringSoon || !socialConnection.refreshToken) {
    return decryptToken(socialConnection.accessToken);
  }

  const refreshed = await provider.refreshAccessToken(decryptToken(socialConnection.refreshToken));
  await prisma.socialConnection.update({
    where: { id: socialConnection.id },
    data: { accessToken: encryptToken(refreshed.accessToken), tokenExpiresAt: refreshed.expiresAt ?? null },
  });
  return refreshed.accessToken;
}

// Finds new tagged videos across every connected Instagram/YouTube account
// for a playlist's owner and inserts them as `source: AUTO`. Each newly
// inserted video is handed off to the ai-metadata worker to get a title
// and description before the creator sees it.
async function processTagScan(job: Job<TagScanJobData>) {
  const { playlistId } = job.data;
  const playlist = await prisma.playlist.findUnique({ where: { id: playlistId } });
  if (!playlist || !playlist.autoUploadEnabled || !playlist.trackingTag) return;

  const scanLog = await prisma.tagScanJob.create({ data: { playlistId, status: "RUNNING" } });
  let videosFound = 0;

  try {
    const connections = await prisma.socialConnection.findMany({
      where: { userId: playlist.userId, status: "ACTIVE" },
    });

    const existingExternalIds = new Set(
      (await prisma.video.findMany({ where: { playlistId }, select: { externalId: true } }))
        .map((v) => v.externalId)
        .filter((id): id is string => Boolean(id))
    );

    const maxPosition = await prisma.video.aggregate({ where: { playlistId }, _max: { position: true } });
    let nextPosition = (maxPosition._max.position ?? -1) + 1;

    for (const socialConnection of connections) {
      const provider = getSocialProvider(socialConnection.platform);
      try {
        const accessToken = await getValidAccessToken(socialConnection, provider);
        const videos = await provider.fetchVideosByTag(accessToken, socialConnection.externalAccountId, playlist.trackingTag);

        for (const found of videos) {
          if (existingExternalIds.has(found.externalId)) continue;

          const created = await prisma.video.create({
            data: {
              playlistId,
              title: found.title,
              description: found.description,
              platform: found.platform,
              url: found.url,
              externalId: found.externalId,
              thumbnailUrl: found.thumbnailUrl,
              publishedAt: found.publishedAt,
              position: nextPosition++,
              source: "AUTO",
            },
          });

          existingExternalIds.add(found.externalId);
          videosFound++;
          await enqueueAiMetadata(created.id);
        }
      } catch (err) {
        console.error(`[tag-scan] ${socialConnection.platform} fetch failed for playlist ${playlistId}:`, err);
      }
    }

    await prisma.tagScanJob.update({
      where: { id: scanLog.id },
      data: { status: "SUCCESS", videosFound, finishedAt: new Date() },
    });
  } catch (err) {
    await prisma.tagScanJob.update({
      where: { id: scanLog.id },
      data: { status: "FAILED", error: err instanceof Error ? err.message : "Unknown error", finishedAt: new Date() },
    });
    throw err;
  }
}

export function startTagScanWorker() {
  return new Worker<TagScanJobData>("tag-scan", processTagScan, { connection, concurrency: 3 });
}
