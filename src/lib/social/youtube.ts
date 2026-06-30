import { ofetch } from "ofetch";
import type { ConnectedAccountProfile, FetchedVideo, OAuthTokens, SocialProvider } from "./types";

// YouTube Data API v3 — free quota (10,000 units/day by default), no
// required billing. Requires a Google Cloud project with the "YouTube Data
// API v3" enabled and OAuth consent screen configured; reuses
// GOOGLE_CLIENT_ID/SECRET so creators only authorize once per scope set.
const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/userinfo.profile",
].join(" ");

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

function redirectUri() {
  return `${process.env.APP_URL}/api/social/callback/youtube`;
}

export const youtubeProvider: SocialProvider = {
  platform: "YOUTUBE",

  buildAuthUrl(state: string) {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      redirect_uri: redirectUri(),
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      scope: SCOPES,
      state,
    });
    return `${AUTH_URL}?${params.toString()}`;
  },

  async exchangeCode(code: string): Promise<OAuthTokens> {
    const res = await ofetch<{
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope: string;
    }>(TOKEN_URL, {
      method: "POST",
      body: {
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
      },
    });
    return {
      accessToken: res.access_token,
      refreshToken: res.refresh_token,
      expiresAt: new Date(Date.now() + res.expires_in * 1000),
      scope: res.scope,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    const res = await ofetch<{ access_token: string; expires_in: number; scope: string }>(TOKEN_URL, {
      method: "POST",
      body: {
        refresh_token: refreshToken,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        grant_type: "refresh_token",
      },
    });
    return {
      accessToken: res.access_token,
      refreshToken,
      expiresAt: new Date(Date.now() + res.expires_in * 1000),
      scope: res.scope,
    };
  },

  async fetchProfile(accessToken: string): Promise<ConnectedAccountProfile> {
    const res = await ofetch<{
      items: { id: string; snippet: { title: string; thumbnails: { default: { url: string } } } }[];
    }>("https://www.googleapis.com/youtube/v3/channels", {
      query: { part: "snippet", mine: true },
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const channel = res.items[0];
    if (!channel) throw new Error("No YouTube channel found for this Google account");
    return {
      externalAccountId: channel.id,
      username: channel.snippet.title,
      displayName: channel.snippet.title,
      avatarUrl: channel.snippet.thumbnails?.default?.url,
    };
  },

  async fetchVideosByTag(accessToken: string, channelId: string, tag: string): Promise<FetchedVideo[]> {
    const cleanTag = tag.replace(/^#/, "");
    const search = await ofetch<{
      items: { id: { videoId: string } }[];
    }>("https://www.googleapis.com/youtube/v3/search", {
      query: {
        part: "id",
        channelId,
        q: `#${cleanTag}`,
        type: "video",
        order: "date",
        maxResults: 25,
      },
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const ids = search.items.map((i) => i.id.videoId).filter(Boolean);
    if (ids.length === 0) return [];

    const details = await ofetch<{
      items: {
        id: string;
        snippet: { title: string; description: string; publishedAt: string; thumbnails: { high?: { url: string }; default: { url: string } } };
        contentDetails: { duration: string };
      }[];
    }>("https://www.googleapis.com/youtube/v3/videos", {
      query: { part: "snippet,contentDetails", id: ids.join(",") },
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return details.items
      .filter((v) => isShortFormDuration(v.contentDetails.duration))
      .filter((v) => matchesTag(v.snippet.title, v.snippet.description, cleanTag))
      .map((v) => ({
        externalId: v.id,
        title: v.snippet.title,
        description: v.snippet.description || null,
        url: `https://youtube.com/shorts/${v.id}`,
        thumbnailUrl: v.snippet.thumbnails.high?.url ?? v.snippet.thumbnails.default.url,
        publishedAt: new Date(v.snippet.publishedAt),
        platform: "YOUTUBE" as const,
      }));
  },
};

function matchesTag(title: string, description: string, tag: string) {
  const needle = `#${tag}`.toLowerCase();
  return title.toLowerCase().includes(needle) || description.toLowerCase().includes(needle);
}

// ISO 8601 duration, e.g. "PT45S". Shorts are <= 3 minutes.
function isShortFormDuration(duration: string) {
  const match = duration.match(/PT(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return false;
  const minutes = Number(match[1] ?? 0);
  const seconds = Number(match[2] ?? 0);
  return minutes * 60 + seconds <= 180;
}
