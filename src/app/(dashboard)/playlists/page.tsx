"use client";

import useSWR from "swr";
import { ListVideo } from "lucide-react";
import { fetcher } from "@/lib/api-client";
import { CreatePlaylistDialog } from "@/components/playlist/create-playlist-dialog";
import { PlaylistCard } from "@/components/playlist/playlist-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlaylistDTO } from "@/types";

export default function PlaylistsPage() {
  const { data, isLoading, mutate } = useSWR<{ playlists: PlaylistDTO[] }>("/api/playlists", fetcher);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Playlists</h1>
          <p className="mt-1 text-sm text-muted-foreground">Organize your Reels and Shorts into collections.</p>
        </div>
        <CreatePlaylistDialog
          onCreated={(playlist) => mutate((prev) => ({ playlists: [playlist, ...(prev?.playlists ?? [])] }), false)}
        />
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3.4] w-full" />
          ))}
        </div>
      )}

      {!isLoading && data?.playlists.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-24 text-center">
          <ListVideo className="mb-4 h-10 w-10 text-muted-foreground/50" />
          <h3 className="font-semibold">No playlists yet</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Create your first playlist to start grouping your Reels and Shorts.
          </p>
        </div>
      )}

      {!isLoading && data && data.playlists.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.playlists.map((playlist) => (
            <PlaylistCard key={playlist.id} playlist={playlist} />
          ))}
        </div>
      )}
    </div>
  );
}
