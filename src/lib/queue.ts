import { Queue } from "bullmq";

const connection = {
  // BullMQ wants its own ioredis-compatible connection options, not a
  // shared client instance, so a connection URL is passed directly.
  url: process.env.REDIS_URL ?? "redis://localhost:6379",
};

export const QUEUE_NAMES = {
  tagScan: "tag-scan",
  aiMetadata: "ai-metadata",
} as const;

export interface TagScanJobData {
  playlistId: string;
}

export interface AiMetadataJobData {
  videoId: string;
}

const globalForQueues = globalThis as unknown as {
  tagScanQueue?: Queue<TagScanJobData>;
  aiMetadataQueue?: Queue<AiMetadataJobData>;
};

export const tagScanQueue =
  globalForQueues.tagScanQueue ?? new Queue<TagScanJobData>(QUEUE_NAMES.tagScan, { connection });

export const aiMetadataQueue =
  globalForQueues.aiMetadataQueue ?? new Queue<AiMetadataJobData>(QUEUE_NAMES.aiMetadata, { connection });

if (process.env.NODE_ENV !== "production") {
  globalForQueues.tagScanQueue = tagScanQueue;
  globalForQueues.aiMetadataQueue = aiMetadataQueue;
}

export async function enqueueTagScan(playlistId: string) {
  await tagScanQueue.add(
    "scan",
    { playlistId },
    { jobId: `scan-${playlistId}`, removeOnComplete: 50, removeOnFail: 50 }
  );
}

export async function enqueueAiMetadata(videoId: string) {
  await aiMetadataQueue.add(
    "generate",
    { videoId },
    { jobId: `meta-${videoId}`, removeOnComplete: 50, removeOnFail: 50 }
  );
}
