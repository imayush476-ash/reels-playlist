export type SocialPlatform = "YOUTUBE" | "INSTAGRAM";

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  scope?: string;
}

export interface ConnectedAccountProfile {
  externalAccountId: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
}

export interface FetchedVideo {
  externalId: string;
  title: string;
  description: string | null;
  url: string;
  thumbnailUrl: string | null;
  publishedAt: Date | null;
  platform: SocialPlatform;
}

export interface SocialProvider {
  platform: SocialPlatform;
  buildAuthUrl(state: string): string;
  exchangeCode(code: string): Promise<OAuthTokens>;
  refreshAccessToken(refreshToken: string): Promise<OAuthTokens>;
  fetchProfile(accessToken: string): Promise<ConnectedAccountProfile>;
  /** Returns videos/reels whose caption or title contains `tag`, newest first. */
  fetchVideosByTag(accessToken: string, externalAccountId: string, tag: string): Promise<FetchedVideo[]>;
}
