"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { VideoItem } from "./video-item";
import type { VideoDTO } from "@/types";

export function VideoList({
  videos,
  manual,
  onReorder,
  onEdit,
  onDelete,
}: {
  videos: VideoDTO[];
  manual: boolean;
  onReorder: (orderedIds: string[]) => void;
  onEdit: (video: VideoDTO) => void;
  onDelete: (video: VideoDTO) => void;
}) {
  const [items, setItems] = useState(videos);

  if (items.length !== videos.length || items.some((item, i) => item.id !== videos[i]?.id)) {
    setItems(videos);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    const next = arrayMove(items, oldIndex, newIndex);
    setItems(next);
    onReorder(next.map((v) => v.id));
  }

  if (!manual) {
    return (
      <div className="flex flex-col gap-2">
        {videos.map((video) => (
          <VideoItem key={video.id} video={video} draggable={false} onEdit={() => onEdit(video)} onDelete={() => onDelete(video)} />
        ))}
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col gap-2">
          {items.map((video) => (
            <VideoItem key={video.id} video={video} draggable onEdit={() => onEdit(video)} onDelete={() => onDelete(video)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
