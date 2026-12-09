// Vercel sunucusuz fonksiyonu: POST /api/select {"query": "..."} → karar sözleşmesi (SPEC §3).
// Tam JEV zincirini sunucuda yeniden çalıştırır (guard dahil), yalnızca eşik altındaki sorular LLM'e gider.
// OPENROUTER_API_KEY yalnızca Vercel ortam değişkenindedir; tarayıcıya hiç gönderilmez.

import { readFileSync } from "node:fs";
import { createRouter } from "../web/router.js";
import { openrouterSelector, DEFAULT_MODEL } from "../web/llm.js";

const catalog = JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
const router = createRouter(catalog);

// Ücretsiz katmanı korumak için basit, örnek başına IP sınırı (en iyi çaba).
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const hits = new Map();

function limited(ip) {
  const t = Date.now();
  const arr = (hits.get(ip) || []).filter((x) => t - x < WINDOW_MS);
  arr.push(t);
  hits.set(ip, arr);
  return arr.length > MAX_PER_WINDOW;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST bekleniyor" });
  const query = typeof req.body?.query === "string" ? req.body.query : "";
  const key = process.env.OPENROUTER_API_KEY || "";
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "?";

  const selector = key && !limited(ip)
    ? openrouterSelector({
      key,
      model: process.env.OPENROUTER_MODEL,
      timeoutMs: Number(process.env.ROUTER_TIMEOUT_MS || 2500),
      maxTokens: Number(process.env.LLM_MAX_TOKENS || 400),
    })
    : null;  // anahtar yok / sınır aşıldı → LLM'siz karar (güvenli fallback)

  const out = await router.route(query, { selector: selector || undefined });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Selector-Model", selector ? (process.env.OPENROUTER_MODEL || DEFAULT_MODEL) : "yok");
  return res.status(200).json(out);  // yalnızca sözleşme alanları
}
