"use client";

import { Suspense, useEffect } from "react";
import useSWR from "swr";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { fetcher } from "@/lib/api-client";
import { Skeleton } from "@/components/ui/skeleton";
import { SocialAccountCard } from "@/components/settings/social-account-card";
import type { Platform, SocialConnectionDTO } from "@/types";

function OAuthRedirectToast({ onHandled }: { onHandled: () => void }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const connected = searchParams.get("connected");
    const error = searchParams.get("error");
    if (connected) toast.success(`${connected.charAt(0).toUpperCase()}${connected.slice(1)} connected`);
    if (error) toast.error("Could not connect that account. Please try again.");
    if (connected || error) {
      onHandled();
      router.replace("/settings/accounts");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return null;
}

export default function ConnectedAccountsPage() {
  const { data, isLoading, mutate } = useSWR<{ connections: SocialConnectionDTO[] }>("/api/social/connections", fetcher);

  const platforms: Platform[] = ["YOUTUBE", "INSTAGRAM"];
  const byPlatform = (platform: Platform) => data?.connections.find((c) => c.platform === platform);

  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={null}>
        <OAuthRedirectToast onHandled={() => mutate()} />
      </Suspense>

      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Connected accounts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Link your Instagram and YouTube accounts so we can track tagged videos for auto-upload.
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {platforms.map((platform) => (
            <SocialAccountCard
              key={platform}
              platform={platform}
              connection={byPlatform(platform)}
              onDisconnected={(id) => mutate((prev) => prev && { connections: prev.connections.filter((c) => c.id !== id) }, false)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
