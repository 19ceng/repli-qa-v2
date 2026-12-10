import type { JevConfig } from "./types";

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

/** JEV_BASE_URL kök adres ("https://api.typesafe.ai"), "/v1" ya da tam uç olarak verilebilir; hepsi tam uca çevrilir. */
export function jevEndpoint(raw?: string): string {
  const u = (raw || "https://api.typesafe.ai").trim().replace(/\/+$/, "");
  if (/\/systemone$/.test(u)) return u;
  if (/\/v1$/.test(u)) return `${u}/systemone`;
  return `${u}/v1/systemone`;
}

/** Anahtar yalnızca sunucu ortam değişkeninden okunur; istemciye hiçbir zaman gönderilmez. */
export function jevConfigFromEnv(env: Record<string, string | undefined> = process.env): JevConfig | undefined {
  const apiKey = (env.TYPESAFE_API_KEY ?? "").trim();
  if (!apiKey) return undefined;
  return {
    apiKey,
    baseUrl: jevEndpoint(env.JEV_BASE_URL),
    model: env.JEV_MODEL || "jev-latest",
    timeoutMs: num(env.JEV_TIMEOUT_MS, 2200),
    minConfidence: num(env.JEV_MIN_CONFIDENCE, 0.45),
  };
}
