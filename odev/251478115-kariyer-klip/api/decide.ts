// Vercel serverless fonksiyonu: POST /api/decide  { "question": "..." }  →  SPEC §3 karar nesnesi.
// Cevap YALNIZCA katalog kimliği ve karar meta verisi taşır; içerik üretilmez (TDD-3).
import { decide } from "../src/core/decide";
import { jevConfigFromEnv } from "../src/core/config";
import type { Decision } from "../src/core/types";

const FIELDS = ["clip_id", "confidence", "reason", "fallback", "layer", "latency_ms"] as const;
const pick = (d: Decision) => Object.fromEntries(FIELDS.map((k) => [k, d[k]])) as unknown as Decision;

export default async function handler(req: any, res: any) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).send(JSON.stringify({ error: "yalnızca POST" }));
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { return res.status(400).send(JSON.stringify({ error: "geçersiz JSON" })); } }
  const question = typeof body?.question === "string" ? body.question.slice(0, 2000) : "";
  const d = await decide(question, { jev: jevConfigFromEnv() });
  console.log(`[decide] layer=${d.layer} clip=${d.clip_id} ${d.latency_ms}ms`); // soru metni loglanmaz
  return res.status(200).send(JSON.stringify(pick(d)));
}
