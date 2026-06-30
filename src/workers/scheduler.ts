import { prisma } from "@/lib/prisma";
import { enqueueTagScan } from "@/lib/queue";

// Periodically enqueues a tag-scan job for every playlist that has
// auto-upload turned on. `enqueueTagScan` uses a stable jobId
// (`scan-${playlistId}`) so a playlist already queued/running is skipped
// rather than duplicated.
export function startTagScanScheduler() {
  const intervalMinutes = Number(process.env.TAG_SCAN_INTERVAL_MINUTES ?? 30);

  async function tick() {
    try {
      const playlists = await prisma.playlist.findMany({
        where: { autoUploadEnabled: true, trackingTag: { not: null } },
        select: { id: true },
      });
      await Promise.all(playlists.map((p) => enqueueTagScan(p.id)));
      if (playlists.length > 0) {
        console.log(`[scheduler] queued tag-scan for ${playlists.length} playlist(s)`);
      }
    } catch (err) {
      console.error("[scheduler] failed to queue tag scans:", err);
    }
  }

  tick();
  const handle = setInterval(tick, intervalMinutes * 60 * 1000);
  return () => clearInterval(handle);
}
