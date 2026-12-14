import { createGoogleGenerativeAI } from "@ai-sdk/google";

export const GEMINI_KEY_STORAGE = "leantrack_gemini_api_key_v1";

/**
 * Resolve the language model for meal & body report extraction.
 * Prefers a user-supplied or server-configured Gemini API key directly,
 * falling back to Vercel AI Gateway when configured.
 */
export function resolveVisionModel(headerApiKey?: string | null) {
  const directKey =
    headerApiKey?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();

  if (directKey) {
    const google = createGoogleGenerativeAI({ apiKey: directKey });
    return {
      model: google("gemini-2.5-flash"),
      provider: "gemini-direct" as const,
    };
  }

  if (
    process.env.AI_GATEWAY_API_KEY ||
    process.env.VERCEL_OIDC_TOKEN ||
    process.env.VERCEL
  ) {
    return {
      model: "google/gemini-3.8-flash" as const,
      provider: "vercel-gateway" as const,
    };
  }

  return null;
}

export function getSavedGeminiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function setSavedGeminiKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}
