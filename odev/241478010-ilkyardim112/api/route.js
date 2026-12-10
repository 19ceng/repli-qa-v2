// Vercel serverless fonksiyonu: POST /api/route  { "q": "..." }
// API anahtarı yalnızca burada (sunucuda) okunur; istemciye asla gönderilmez.
import { readFileSync } from "node:fs";
import { createRouter } from "../src/router.js";
import { makeGeminiSelector } from "../src/selectors.js";

const catalog = JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
const llm = makeGeminiSelector({
  apiKey: process.env.GEMINI_API_KEY,
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 2300),
});
const router = createRouter({ catalog, llm });

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST /api/route { q }" });
    return;
  }
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const q = typeof body?.q === "string" ? body.q.slice(0, 2000) : "";
  const out = await router.route(q);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ ...out, llm_enabled: Boolean(llm) });
}
