export type Platform = "YOUTUBE" | "INSTAGRAM";
export type SortMode = "DATE_DESC" | "DATE_ASC" | "MANUAL";
export type VideoSource = "MANUAL" | "AUTO";
export type ConnectionStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

export interface VideoDTO {
  id: string;
  playlistId: string;
  title: string;
  description: string | null;
  platform: Platform;
  url: string;
  externalId: string | null;
  thumbnailUrl: string | null;
  publishedAt: string | null;
  position: number;
  source: VideoSource;
  aiGenerated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistDTO {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  trackingTag: string | null;
  autoUploadEnabled: boolean;
  sortMode: SortMode;
  createdAt: string;
  updatedAt: string;
  videos?: VideoDTO[];
  _count?: { videos: number };
}

export interface SocialConnectionDTO {
  id: string;
  platform: Platform;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  status: ConnectionStatus;
  createdAt: string;
}
