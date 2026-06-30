"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import type { PlaylistDTO } from "@/types";

export function AutoUploadToggle({ playlist, onUpdated }: { playlist: PlaylistDTO; onUpdated: (playlist: PlaylistDTO) => void }) {
  const [loading, setLoading] = useState(false);

  if (!playlist.trackingTag) return null;

  async function handleToggle(enabled: boolean) {
    setLoading(true);
    try {
      const { playlist: updated } = await apiFetch<{ playlist: PlaylistDTO }>(`/api/playlists/${playlist.id}/autoupload`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      onUpdated(updated);
      toast.success(enabled ? "Auto-upload turned on — we'll scan for new tagged videos" : "Auto-upload turned off");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update auto-upload");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
      <Sparkles className="h-4 w-4 text-primary" />
      <Label htmlFor="autoupload" className="cursor-pointer text-sm font-medium">
        Auto-upload
      </Label>
      <Switch id="autoupload" checked={playlist.autoUploadEnabled} disabled={loading} onCheckedChange={handleToggle} />
    </div>
  );
}
