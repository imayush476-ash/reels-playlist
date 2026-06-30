"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import { detectPlatformFromUrl } from "@/lib/validation";
import type { Platform, VideoDTO } from "@/types";

export function AddVideoDialog({ playlistId, onAdded }: { playlistId: string; onAdded: (video: VideoDTO) => void }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState<Platform>("YOUTUBE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  function reset() {
    setUrl("");
    setTitle("");
    setDescription("");
    setPlatform("YOUTUBE");
  }

  function handleUrlChange(value: string) {
    setUrl(value);
    const detected = detectPlatformFromUrl(value);
    if (detected) setPlatform(detected);
  }

  async function handleGenerate() {
    if (!url.trim()) {
      toast.error("Paste a video link first");
      return;
    }
    setGenerating(true);
    try {
      const result = await apiFetch<{ title: string; description: string }>("/api/ai/generate", {
        method: "POST",
        body: JSON.stringify({ playlistId, url, platform }),
      });
      setTitle(result.title);
      setDescription(result.description);
      toast.success("Draft generated — feel free to edit it");
    } catch {
      toast.error("Could not generate a draft right now");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { video } = await apiFetch<{ video: VideoDTO }>(`/api/playlists/${playlistId}/videos`, {
        method: "POST",
        body: JSON.stringify({ title, description, url, platform }),
      });
      toast.success("Video added");
      onAdded(video);
      setOpen(false);
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add video");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Plus className="h-4 w-4" /> Add video
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a video</DialogTitle>
          <DialogDescription>Paste an Instagram Reel or YouTube Shorts link, then write your own copy or let AI draft it.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-[1fr_140px] gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="url">Video link</Label>
              <Input id="url" required value={url} onChange={(e) => handleUrlChange(e.target.value)} placeholder="https://..." />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="platform">Platform</Label>
              <Select value={platform} onValueChange={(v) => setPlatform(v as Platform)}>
                <SelectTrigger id="platform">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="YOUTUBE">YouTube</SelectItem>
                  <SelectItem value="INSTAGRAM">Instagram</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button type="button" variant="secondary" size="sm" className="self-start" onClick={handleGenerate} disabled={generating}>
            <Wand2 className="h-3.5 w-3.5" /> {generating ? "Generating…" : "Generate title & description with AI"}
          </Button>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="5-Minute Garlic Noodles" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description" className="flex items-center gap-1.5">
              Description (optional) {description && <Sparkles className="h-3 w-3 text-primary" />}
            </Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading || !url.trim() || !title.trim()}>
              {loading ? "Adding…" : "Add to playlist"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
