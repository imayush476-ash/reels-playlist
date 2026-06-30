"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Instagram, Trash2, Youtube } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api-client";
import type { Platform, SocialConnectionDTO } from "@/types";

const PLATFORM_META: Record<Platform, { label: string; icon: typeof Youtube; color: string }> = {
  YOUTUBE: { label: "YouTube", icon: Youtube, color: "text-red-600" },
  INSTAGRAM: { label: "Instagram", icon: Instagram, color: "text-pink-600" },
};

export function SocialAccountCard({
  platform,
  connection,
  onDisconnected,
}: {
  platform: Platform;
  connection?: SocialConnectionDTO;
  onDisconnected: (id: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const meta = PLATFORM_META[platform];
  const Icon = meta.icon;

  async function handleDisconnect() {
    if (!connection) return;
    setLoading(true);
    try {
      await apiFetch(`/api/social/connections/${connection.id}`, { method: "DELETE" });
      toast.success(`${meta.label} disconnected`);
      onDisconnected(connection.id);
    } catch {
      toast.error("Could not disconnect account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 pt-6">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary">
            <Icon className={`h-5 w-5 ${meta.color}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium">{meta.label}</p>
              {connection && (
                <Badge variant={connection.status === "ACTIVE" ? "success" : "destructive"}>
                  {connection.status === "ACTIVE" ? "Connected" : connection.status}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {connection ? `@${connection.username ?? connection.displayName}` : `Not connected`}
            </p>
          </div>
        </div>

        {connection ? (
          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={handleDisconnect} disabled={loading}>
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/social/connect/${platform.toLowerCase()}`}>Connect</a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
