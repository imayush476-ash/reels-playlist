import { ofetch } from "ofetch";
import type { ConnectedAccountProfile, FetchedVideo, OAuthTokens, SocialProvider } from "./types";

// Instagram content is read through the Meta Graph API (free). It requires
// a Meta Developer App, and the creator's Instagram account must be a
// Professional (Business/Creator) account connected to a Facebook Page —
// that is a Meta platform requirement, not a cost. See tech-doc.md for the
// full app-review/setup checklist.
const GRAPH_VERSION = "v19.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const SCOPES = ["instagram_basic", "pages_show_list", "pages_read_engagement", "business_management"].join(",");

function redirectUri() {
  return process.env.META_REDIRECT_URI ?? `${process.env.APP_URL}/api/social/callback/instagram`;
}

export const instagramProvider: SocialProvider = {
  platform: "INSTAGRAM",

  buildAuthUrl(state: string) {
    const params = new URLSearchParams({
      client_id: process.env.META_APP_ID ?? "",
      redirect_uri: redirectUri(),
      response_type: "code",
      scope: SCOPES,
      state,
    });
    return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
  },

  async exchangeCode(code: string): Promise<OAuthTokens> {
    const shortLived = await ofetch<{ access_token: string; expires_in: number }>(`${GRAPH_BASE}/oauth/access_token`, {
      query: {
        client_id: process.env.META_APP_ID,
        client_secret: process.env.META_APP_SECRET,
        redirect_uri: redirectUri(),
        code,
      },
    });

    // Exchange for a long-lived token (~60 days) so we don't need a refresh
    // token flow; the worker re-extends it on each successful scan.
    const longLived = await ofetch<{ access_token: string; expires_in: number }>(`${GRAPH_BASE}/oauth/access_token`, {
      query: {
        grant_type: "fb_exchange_token",
        client_id: process.env.META_APP_ID,
        client_secret: process.env.META_APP_SECRET,
        fb_exchange_token: shortLived.access_token,
      },
    });

    return {
      accessToken: longLived.access_token,
      expiresAt: new Date(Date.now() + longLived.expires_in * 1000),
      scope: SCOPES,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
    // Meta has no refresh-token grant; re-extend the current long-lived token.
    const res = await ofetch<{ access_token: string; expires_in: number }>(`${GRAPH_BASE}/oauth/access_token`, {
      query: {
        grant_type: "fb_exchange_token",
        client_id: process.env.META_APP_ID,
        client_secret: process.env.META_APP_SECRET,
        fb_exchange_token: refreshToken,
      },
    });
    return { accessToken: res.access_token, expiresAt: new Date(Date.now() + res.expires_in * 1000) };
  },

  async fetchProfile(accessToken: string): Promise<ConnectedAccountProfile> {
    const igUserId = await resolveIgUserId(accessToken);
    const profile = await ofetch<{ username: string; name?: string; profile_picture_url?: string }>(`${GRAPH_BASE}/${igUserId}`, {
      query: { fields: "username,name,profile_picture_url", access_token: accessToken },
    });
    return {
      externalAccountId: igUserId,
      username: profile.username,
      displayName: profile.name ?? profile.username,
      avatarUrl: profile.profile_picture_url,
    };
  },

  async fetchVideosByTag(accessToken: string, igUserId: string, tag: string): Promise<FetchedVideo[]> {
    const cleanTag = `#${tag.replace(/^#/, "")}`.toLowerCase();

    const media = await ofetch<{
      data: {
        id: string;
        caption?: string;
        media_type: string;
        media_product_type?: string;
        media_url?: string;
        thumbnail_url?: string;
        permalink: string;
        timestamp: string;
      }[];
    }>(`${GRAPH_BASE}/${igUserId}/media`, {
      query: {
        fields: "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp",
        limit: 50,
        access_token: accessToken,
      },
    });

    return media.data
      .filter((m) => (m.media_product_type === "REELS" || m.media_type === "VIDEO") && m.caption?.toLowerCase().includes(cleanTag))
      .map((m) => ({
        externalId: m.id,
        title: deriveTitleFromCaption(m.caption ?? ""),
        description: m.caption ?? null,
        url: m.permalink,
        thumbnailUrl: m.thumbnail_url ?? m.media_url ?? null,
        publishedAt: new Date(m.timestamp),
        platform: "INSTAGRAM" as const,
      }));
  },
};

async function resolveIgUserId(accessToken: string): Promise<string> {
  const pages = await ofetch<{ data: { id: string; instagram_business_account?: { id: string } }[] }>(`${GRAPH_BASE}/me/accounts`, {
    query: { fields: "instagram_business_account", access_token: accessToken },
  });
  const withIg = pages.data.find((p) => p.instagram_business_account?.id);
  if (!withIg?.instagram_business_account) {
    throw new Error("No Instagram professional account connected to any of this user's Facebook Pages");
  }
  return withIg.instagram_business_account.id;
}

function deriveTitleFromCaption(caption: string) {
  const firstLine = caption.split("\n")[0]?.trim() ?? "";
  return firstLine.length > 0 ? firstLine.slice(0, 100) : "Untitled Reel";
}
