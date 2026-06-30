import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { getSocialProvider } from "@/lib/social";
import { encryptToken } from "@/lib/crypto";
import type { SocialPlatform } from "@/lib/social/types";

const PLATFORMS: SocialPlatform[] = ["YOUTUBE", "INSTAGRAM"];

export async function GET(request: NextRequest, { params }: { params: { platform: string } }) {
  const platform = params.platform.toUpperCase() as SocialPlatform;
  const settingsUrl = new URL("/settings/accounts", request.url);

  if (!PLATFORMS.includes(platform)) {
    return NextResponse.json({ error: "Unsupported platform" }, { status: 400 });
  }

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    settingsUrl.searchParams.set("error", oauthError);
    return NextResponse.redirect(settingsUrl);
  }

  if (!code || !state) {
    settingsUrl.searchParams.set("error", "missing_code_or_state");
    return NextResponse.redirect(settingsUrl);
  }

  const userId = await redis.get(`oauth:state:${state}`);
  if (!userId) {
    settingsUrl.searchParams.set("error", "invalid_or_expired_state");
    return NextResponse.redirect(settingsUrl);
  }
  await redis.del(`oauth:state:${state}`);

  try {
    const provider = getSocialProvider(platform);
    const tokens = await provider.exchangeCode(code);
    const profile = await provider.fetchProfile(tokens.accessToken);

    await prisma.socialConnection.upsert({
      where: {
        userId_platform_externalAccountId: {
          userId,
          platform,
          externalAccountId: profile.externalAccountId,
        },
      },
      create: {
        userId,
        platform,
        externalAccountId: profile.externalAccountId,
        username: profile.username,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        accessToken: encryptToken(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
        tokenExpiresAt: tokens.expiresAt,
        scopes: tokens.scope,
        status: "ACTIVE",
      },
      update: {
        username: profile.username,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        accessToken: encryptToken(tokens.accessToken),
        refreshToken: tokens.refreshToken ? encryptToken(tokens.refreshToken) : undefined,
        tokenExpiresAt: tokens.expiresAt,
        scopes: tokens.scope,
        status: "ACTIVE",
      },
    });

    settingsUrl.searchParams.set("connected", platform.toLowerCase());
    return NextResponse.redirect(settingsUrl);
  } catch (err) {
    console.error(`[social/callback/${platform}] failed:`, err);
    settingsUrl.searchParams.set("error", "connection_failed");
    return NextResponse.redirect(settingsUrl);
  }
}
