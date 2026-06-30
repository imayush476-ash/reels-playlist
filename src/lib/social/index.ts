import type { SocialPlatform, SocialProvider } from "./types";
import { youtubeProvider } from "./youtube";
import { instagramProvider } from "./instagram";

const providers: Record<SocialPlatform, SocialProvider> = {
  YOUTUBE: youtubeProvider,
  INSTAGRAM: instagramProvider,
};

export function getSocialProvider(platform: SocialPlatform): SocialProvider {
  return providers[platform];
}

export * from "./types";
