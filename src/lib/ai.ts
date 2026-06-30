import { ofetch } from "ofetch";

export interface ExistingVideoSample {
  title: string;
  description?: string | null;
}

export interface GenerateMetadataInput {
  playlistName: string;
  playlistDescription?: string | null;
  existingVideos: ExistingVideoSample[];
  sourceUrl: string;
  platform: "YOUTUBE" | "INSTAGRAM";
}

export interface GeneratedMetadata {
  title: string;
  description: string;
}

const SYSTEM_PROMPT = `You are a social media copywriter. You write short, punchy titles and
descriptions for Instagram Reels and YouTube Shorts that match the voice and
formatting conventions of a creator's existing videos. Always respond with
strict JSON of the shape {"title": string, "description": string} and
nothing else - no markdown, no commentary.`;

function buildPrompt(input: GenerateMetadataInput): string {
  const samples = input.existingVideos
    .slice(0, 10)
    .map((v, i) => `${i + 1}. Title: "${v.title}"${v.description ? `\n   Description: "${v.description}"` : ""}`)
    .join("\n");

  return [
    `Playlist: "${input.playlistName}"`,
    input.playlistDescription ? `Playlist description: "${input.playlistDescription}"` : null,
    samples ? `Existing videos in this playlist, in order:\n${samples}` : "This is the first video in the playlist.",
    `New ${input.platform === "YOUTUBE" ? "YouTube Short" : "Instagram Reel"} to title: ${input.sourceUrl}`,
    `Write a title (max 100 characters) and a description (max 300 characters) for the new video that matches the tone, style, and any recurring naming pattern of the existing videos. Respond with JSON only.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function fallbackMetadata(input: GenerateMetadataInput): GeneratedMetadata {
  const count = input.existingVideos.length + 1;
  return {
    title: `${input.playlistName} #${count}`,
    description: input.playlistDescription ?? "",
  };
}

function extractJson(text: string): GeneratedMetadata | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    if (typeof parsed.title === "string" && typeof parsed.description === "string") {
      return { title: parsed.title.trim(), description: parsed.description.trim() };
    }
  } catch {
    return null;
  }
  return null;
}

async function generateWithOllama(prompt: string): Promise<string> {
  const baseUrl = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL ?? "llama3.1";
  const res = await ofetch<{ message: { content: string } }>(`${baseUrl}/api/chat`, {
    method: "POST",
    body: {
      model,
      stream: false,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      format: "json",
    },
    timeout: 30_000,
  });
  return res.message.content;
}

async function generateWithOpenAiCompatible(prompt: string): Promise<string> {
  const baseUrl = process.env.AI_API_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!baseUrl || !model) throw new Error("AI_API_BASE_URL and AI_MODEL must be set for AI_PROVIDER=openai-compatible");

  const res = await ofetch<{ choices: { message: { content: string } }[] }>(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    body: {
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
    },
    timeout: 30_000,
  });
  return res.choices[0]?.message.content ?? "";
}

/**
 * Generates a title + description for a new playlist video by sampling the
 * titles/descriptions already in the playlist. Defaults to a self-hosted
 * Ollama model (free, no per-token cost); set AI_PROVIDER=openai-compatible
 * to point at any OpenAI-compatible endpoint (e.g. a free-tier Groq/OpenRouter
 * model) instead.
 */
export async function generateVideoMetadata(input: GenerateMetadataInput): Promise<GeneratedMetadata> {
  const prompt = buildPrompt(input);
  const provider = process.env.AI_PROVIDER ?? "ollama";

  try {
    const raw = provider === "openai-compatible" ? await generateWithOpenAiCompatible(prompt) : await generateWithOllama(prompt);
    const parsed = extractJson(raw);
    if (parsed) return parsed;
  } catch (err) {
    console.error("[ai] generation failed, using fallback metadata:", err);
  }

  return fallbackMetadata(input);
}
