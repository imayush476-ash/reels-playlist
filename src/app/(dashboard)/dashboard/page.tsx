import Link from "next/link";
import { ArrowRight, ListVideo, Sparkles, Tag } from "lucide-react";
import { getServerSession } from "@/lib/get-session";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlaylistCard } from "@/components/playlist/playlist-card";

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) return null;

  const [playlists, videoCount, autoUploadCount, connectionCount] = await Promise.all([
    prisma.playlist.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      take: 3,
      include: { _count: { select: { videos: true } }, videos: { orderBy: { publishedAt: "desc" }, take: 1, select: { thumbnailUrl: true } } },
    }),
    prisma.video.count({ where: { playlist: { userId: session.user.id } } }),
    prisma.playlist.count({ where: { userId: session.user.id, autoUploadEnabled: true } }),
    prisma.socialConnection.count({ where: { userId: session.user.id, status: "ACTIVE" } }),
  ]);

  const stats = [
    { label: "Total videos", value: videoCount, icon: ListVideo },
    { label: "Auto-upload playlists", value: autoUploadCount, icon: Sparkles },
    { label: "Connected accounts", value: connectionCount, icon: Tag },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {session.user.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Here&apos;s what&apos;s happening across your playlists.</p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight">{stat.value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <stat.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Recent playlists</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/playlists">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {playlists.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16 text-center">
              <p className="text-sm text-muted-foreground">No playlists yet.</p>
              <Button className="mt-4" asChild>
                <Link href="/playlists">Create your first playlist</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {playlists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
