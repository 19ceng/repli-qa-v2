// Vercel serverless fonksiyonu. API anahtarlari burada (sunucu tarafinda) kalir,
// istemciye asla gonderilmez. Frontend sadece bu endpoint'e { query, provider } POST eder.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { route } from "../src/router/index.js";
import { selectWithGemini } from "../src/router/providers/gemini.js";
import { selectWithOpenRouter } from "../src/router/providers/openrouter.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(__dirname, "..", "catalog.json"), "utf8"));

const PROVIDERS = {
  gemini: selectWithGemini,
  openrouter: selectWithOpenRouter,
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Yalnizca POST destekleniyor." });
    return;
  }

  const { query, provider } = req.body ?? {};
  const providerKey = PROVIDERS[provider] ? provider : "gemini";
  const llmSelect = PROVIDERS[providerKey];

  const result = await route(String(query ?? ""), catalog, (q, cat) => llmSelect(q, cat));
  res.status(200).json({ ...result, provider: providerKey });
}
