import { route } from "../src/router.js";

/**
 * Vercel Serverless Function (/api/route)
 * API anahtari (GEMINI_API_KEY / OPENROUTER_API_KEY) yalnizca sunucu ortaminda tutulur.
 */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const query = typeof req.body === "string" ? JSON.parse(req.body).query : req.body?.query;
    const decision = await route(String(query ?? ""));
    res.status(200).json(decision);
  } catch {
    res.status(400).json({ error: "Geçersiz istek" });
  }
}
