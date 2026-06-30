"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, Tag, Trash2 } from "lucide-react";
import { fetcher, apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditPlaylistDialog } from "@/components/playlist/edit-playlist-dialog";
import { AddVideoDialog } from "@/components/playlist/add-video-dialog";
import { EditVideoDialog } from "@/components/playlist/edit-video-dialog";
import { AutoUploadToggle } from "@/components/playlist/autoupload-toggle";
import { SortModeSelect } from "@/components/playlist/sort-mode-select";
import { VideoList } from "@/components/playlist/video-list";
import type { PlaylistDTO, SortMode, VideoDTO } from "@/types";
import { useRouter } from "next/navigation";

export default function PlaylistDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { data, isLoading, mutate } = useSWR<{ playlist: PlaylistDTO }>(`/api/playlists/${params.id}`, fetcher);
  const [editingVideo, setEditingVideo] = useState<VideoDTO | null>(null);
  const [deletingVideo, setDeletingVideo] = useState<VideoDTO | null>(null);
  const [deletingPlaylist, setDeletingPlaylist] = useState(false);
  const [busy, setBusy] = useState(false);

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-3xl">
        <Skeleton className="mb-6 h-8 w-64" />
        <Skeleton className="mb-3 h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const playlist = data.playlist;

  async function handleSortModeChange(mode: SortMode) {
    const updated = await apiFetch<{ playlist: PlaylistDTO }>(`/api/playlists/${playlist.id}`, {
      method: "PATCH",
      body: JSON.stringify({ sortMode: mode }),
    });
    mutate({ playlist: { ...playlist, ...updated.playlist, videos: playlist.videos } }, false);
  }

  async function handleReorder(orderedIds: string[]) {
    mutate(
      (prev) =>
        prev && {
          playlist: {
            ...prev.playlist,
            videos: orderedIds
              .map((id) => prev.playlist.videos?.find((v) => v.id === id))
              .filter((v): v is VideoDTO => Boolean(v)),
          },
        },
      false
    );
    try {
      await apiFetch(`/api/playlists/${playlist.id}/videos/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ order: orderedIds }),
      });
    } catch {
      toast.error("Could not save the new order");
      mutate();
    }
  }

  async function handleDeleteVideo() {
    if (!deletingVideo) return;
    setBusy(true);
    try {
      await apiFetch(`/api/videos/${deletingVideo.id}`, { method: "DELETE" });
      mutate(
        (prev) => prev && { playlist: { ...prev.playlist, videos: prev.playlist.videos?.filter((v) => v.id !== deletingVideo.id) } },
        false
      );
      toast.success("Video removed");
      setDeletingVideo(null);
    } catch {
      toast.error("Could not remove video");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePlaylist() {
    setBusy(true);
    try {
      await apiFetch(`/api/playlists/${playlist.id}`, { method: "DELETE" });
      toast.success("Playlist deleted");
      router.push("/playlists");
    } catch {
      toast.error("Could not delete playlist");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/playlists" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to playlists
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{playlist.name}</h1>
          {playlist.description && <p className="mt-1 text-sm text-muted-foreground">{playlist.description}</p>}
          {playlist.trackingTag && (
            <Badge variant="secondary" className="mt-2 gap-1">
              <Tag className="h-3 w-3" /> {playlist.trackingTag}
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <EditPlaylistDialog playlist={playlist} onUpdated={(p) => mutate({ playlist: { ...playlist, ...p } }, false)} />
          <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeletingPlaylist(true)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AutoUploadToggle playlist={playlist} onUpdated={(p) => mutate({ playlist: { ...playlist, ...p } }, false)} />
          <SortModeSelect value={playlist.sortMode} onChange={handleSortModeChange} />
        </div>
        <AddVideoDialog
          playlistId={playlist.id}
          onAdded={(video) => mutate((prev) => prev && { playlist: { ...prev.playlist, videos: [video, ...(prev.playlist.videos ?? [])] } }, false)}
        />
      </div>

      {playlist.videos && playlist.videos.length > 0 ? (
        <VideoList
          videos={playlist.videos}
          manual={playlist.sortMode === "MANUAL"}
          onReorder={handleReorder}
          onEdit={setEditingVideo}
          onDelete={setDeletingVideo}
        />
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
          <p className="text-sm text-muted-foreground">No videos in this playlist yet.</p>
        </div>
      )}

      <EditVideoDialog
        video={editingVideo}
        onOpenChange={(open) => !open && setEditingVideo(null)}
        onUpdated={(video) =>
          mutate((prev) => prev && { playlist: { ...prev.playlist, videos: prev.playlist.videos?.map((v) => (v.id === video.id ? video : v)) } }, false)
        }
      />

      <ConfirmDialog
        open={Boolean(deletingVideo)}
        onOpenChange={(open) => !open && setDeletingVideo(null)}
        title="Remove this video?"
        description="This will remove the video from the playlist. This can't be undone."
        confirmLabel="Remove"
        loading={busy}
        onConfirm={handleDeleteVideo}
      />

      <ConfirmDialog
        open={deletingPlaylist}
        onOpenChange={setDeletingPlaylist}
        title="Delete this playlist?"
        description={`"${playlist.name}" and all ${playlist.videos?.length ?? 0} of its videos will be permanently deleted.`}
        confirmLabel="Delete playlist"
        loading={busy}
        onConfirm={handleDeletePlaylist}
      />
    </div>
  );
}
