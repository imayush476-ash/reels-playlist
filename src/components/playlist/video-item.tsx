"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { ExternalLink, GripVertical, Instagram, Pencil, Sparkles, Trash2, Youtube } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { VideoDTO } from "@/types";

export function VideoItem({
  video,
  draggable,
  onEdit,
  onDelete,
}: {
  video: VideoDTO;
  draggable: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: video.id, disabled: !draggable });

  const style = { transform: CSS.Transform.toString(transform), transition };
  const PlatformIcon = video.platform === "YOUTUBE" ? Youtube : Instagram;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-sm",
        isDragging && "z-10 opacity-80 shadow-md"
      )}
    >
      {draggable && (
        <button
          type="button"
          className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary">
        {video.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <PlatformIcon className="h-5 w-5 text-muted-foreground/60" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <PlatformIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <p className="truncate text-sm font-medium">{video.title}</p>
        </div>
        {video.description && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{video.description}</p>}
        <div className="mt-1 flex items-center gap-1.5">
          {video.publishedAt && <span className="text-xs text-muted-foreground">{format(new Date(video.publishedAt), "MMM d, yyyy")}</span>}
          {video.source === "AUTO" && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
              Auto-tracked
            </Badge>
          )}
          {video.aiGenerated && (
            <Badge variant="accent" className="gap-1 px-1.5 py-0 text-[10px]">
              <Sparkles className="h-2.5 w-2.5" /> AI
            </Badge>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
          <a href={video.url} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
