import Link from "next/link";
import { ListVideo, Sparkles, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface PlaylistCardData {
  id: string;
  name: string;
  description: string | null;
  trackingTag: string | null;
  autoUploadEnabled: boolean;
  _count?: { videos: number };
  videos?: { thumbnailUrl: string | null }[];
}

export function PlaylistCard({ playlist }: { playlist: PlaylistCardData }) {
  const thumbnail = playlist.videos?.[0]?.thumbnailUrl;

  return (
    <Link href={`/playlists/${playlist.id}`}>
      <Card className="group h-full overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative flex aspect-video items-center justify-center bg-secondary">
          {thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbnail} alt="" className="h-full w-full object-cover" />
          ) : (
            <ListVideo className="h-8 w-8 text-muted-foreground/50" />
          )}
          {playlist.autoUploadEnabled && (
            <Badge variant="accent" className="absolute right-2 top-2">
              <Sparkles className="h-3 w-3" /> Auto
            </Badge>
          )}
        </div>
        <CardContent className="pt-4">
          <h3 className="truncate font-semibold">{playlist.name}</h3>
          {playlist.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{playlist.description}</p>}
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <span>{playlist._count?.videos ?? 0} videos</span>
            {playlist.trackingTag && (
              <Badge variant="secondary" className="gap-1">
                <Tag className="h-3 w-3" /> {playlist.trackingTag}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
