"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Sparkles, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import type { PlaylistDTO } from "@/types";

export function EditPlaylistDialog({ playlist, onUpdated }: { playlist: PlaylistDTO; onUpdated: (playlist: PlaylistDTO) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description ?? "");
  const [trackingTag, setTrackingTag] = useState(playlist.trackingTag ?? "");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setName(playlist.name);
    setDescription(playlist.description ?? "");
    setTrackingTag(playlist.trackingTag ?? "");
  }, [playlist]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      const { playlist: updated } = await apiFetch<{ playlist: PlaylistDTO }>(`/api/playlists/${playlist.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, description, trackingTag }),
      });
      toast.success("Playlist updated");
      onUpdated(updated);
      setOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      try {
        setErrors(JSON.parse(message).fieldErrors ?? {});
      } catch {
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit playlist</DialogTitle>
          <DialogDescription>Update the name, description, or tracking tag.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-name">Name</Label>
            <Input id="edit-name" required value={name} onChange={(e) => setName(e.target.value)} />
            {errors.name && <p className="text-xs text-destructive">{errors.name[0]}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-desc">Description (optional)</Label>
            <Textarea id="edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-tag" className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" /> Tracking tag (optional)
            </Label>
            <Input id="edit-tag" value={trackingTag} onChange={(e) => setTrackingTag(e.target.value.replace(/\s/g, ""))} />
            {errors.trackingTag && <p className="text-xs text-destructive">{errors.trackingTag[0]}</p>}
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              Removing the tag will turn off auto-upload for this playlist.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
