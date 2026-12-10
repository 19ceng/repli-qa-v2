import type { JevConfig } from "./types";

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

/** Anahtar yalnızca sunucu ortam değişkeninden okunur; istemciye hiçbir zaman gönderilmez. */
export function jevConfigFromEnv(env: Record<string, string | undefined> = process.env): JevConfig | undefined {
  const apiKey = (env.TYPESAFE_API_KEY ?? "").trim();
  if (!apiKey) return undefined;
  return {
    apiKey,
    baseUrl: env.JEV_BASE_URL || "https://api.typesafe.ai/v1/systemone",
    model: env.JEV_MODEL || "jev-latest",
    timeoutMs: num(env.JEV_TIMEOUT_MS, 2200),
    minConfidence: num(env.JEV_MIN_CONFIDENCE, 0.45),
  };
}
