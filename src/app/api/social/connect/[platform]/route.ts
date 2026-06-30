import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getServerSession } from "@/lib/get-session";
import { getSocialProvider } from "@/lib/social";
import { redis } from "@/lib/redis";
import type { SocialPlatform } from "@/lib/social/types";

const PLATFORMS: SocialPlatform[] = ["YOUTUBE", "INSTAGRAM"];

export async function GET(request: NextRequest, { params }: { params: { platform: string } }) {
  const platform = params.platform.toUpperCase() as SocialPlatform;
  if (!PLATFORMS.includes(platform)) {
    return NextResponse.json({ error: "Unsupported platform" }, { status: 400 });
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const state = randomBytes(16).toString("hex");
  // Short-lived state -> userId mapping verified in the callback, so the
  // OAuth round trip can't be hijacked to attach a social account to the
  // wrong user.
  await redis.set(`oauth:state:${state}`, session.user.id, "EX", 600);

  const provider = getSocialProvider(platform);
  return NextResponse.redirect(provider.buildAuthUrl(state));
}
