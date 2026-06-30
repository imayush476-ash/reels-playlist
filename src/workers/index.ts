import { startTagScanWorker } from "./tag-scan.worker";
import { startAiMetadataWorker } from "./ai-metadata.worker";
import { startTagScanScheduler } from "./scheduler";

// Entry point for the standalone worker process. Run with `npm run worker`
// (or the `worker` service in docker-compose.yml) — separate from the
// Next.js web process so a slow AI/social API call never blocks requests.
async function main() {
  const tagScanWorker = startTagScanWorker();
  const aiMetadataWorker = startAiMetadataWorker();
  const stopScheduler = startTagScanScheduler();

  console.log("[workers] tag-scan and ai-metadata workers started");

  const shutdown = async () => {
    console.log("[workers] shutting down…");
    stopScheduler();
    await Promise.all([tagScanWorker.close(), aiMetadataWorker.close()]);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[workers] fatal error:", err);
  process.exit(1);
});
