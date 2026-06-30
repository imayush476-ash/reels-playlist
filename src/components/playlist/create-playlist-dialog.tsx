"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Sparkles, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import type { PlaylistDTO } from "@/types";

export function CreatePlaylistDialog({ onCreated }: { onCreated: (playlist: PlaylistDTO) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trackingTag, setTrackingTag] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  function reset() {
    setName("");
    setDescription("");
    setTrackingTag("");
    setErrors({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      const { playlist } = await apiFetch<{ playlist: PlaylistDTO }>("/api/playlists", {
        method: "POST",
        body: JSON.stringify({ name, description, trackingTag }),
      });
      toast.success(`"${playlist.name}" created`);
      onCreated(playlist);
      setOpen(false);
      reset();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      try {
        const parsed = JSON.parse(message);
        setErrors(parsed.fieldErrors ?? {});
      } catch {
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> New playlist
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a playlist</DialogTitle>
          <DialogDescription>Group your Reels and Shorts together. You can add videos after creating it.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Quick Recipes" />
            {errors.name && <p className="text-xs text-destructive">{errors.name[0]}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="30-second recipes for busy weeknights"
              rows={3}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="trackingTag" className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" /> Tracking tag (optional)
            </Label>
            <Input
              id="trackingTag"
              value={trackingTag}
              onChange={(e) => setTrackingTag(e.target.value.replace(/\s/g, ""))}
              placeholder="quickrecipes"
            />
            {errors.trackingTag && <p className="text-xs text-destructive">{errors.trackingTag[0]}</p>}
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              If you stamp this hashtag in your captions, you can turn on auto-upload afterwards to pull matching videos automatically.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? "Creating…" : "Create playlist"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
