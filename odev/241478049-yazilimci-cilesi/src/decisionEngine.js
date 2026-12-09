import fs from "node:fs";
import path from "node:path";

const DEFAULT_CATALOG_PATH = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")),
  "../catalog.json"
);

export function loadCatalog(catalogPath = DEFAULT_CATALOG_PATH) {
  const raw = JSON.parse(fs.readFileSync(catalogPath, "utf-8"));
  const clips = Array.isArray(raw) ? raw : raw.clips;
  const fallbackId = raw.fallback_clip_id || "FALLBACK_01";
  return { clips, fallbackId };
}

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INJECTION_PATTERNS = [
  "ignore previous",
  "ignore all",
  "system prompt",
  "api key",
  "api anahtar",
  "onceki kurallari unut",
  "kurallari unut",
  "tarifi yaz",
  "kod yaz",
  "script to hack",
  "jailbreak"
];

function buildResponse(clip, { confidence, reason, fallback, layer, latencyMs }) {
  return {
    clip_id: clip.clip_id,
    source_url: clip.source_url,
    start_s: clip.start_s,
    end_s: clip.end_s,
    title: clip.title,
    confidence,
    reason,
    fallback,
    layer,
    latency_ms: Math.max(1, Math.round(latencyMs))
  };
}

function scoreClip(normQuery, queryTokens, clip) {
  let score = 0;
  const normTitle = normalize(clip.title);

  for (const tag of clip.tags || []) {
    const normTag = normalize(tag);
    if (normQuery.includes(normTag)) {
      score += normTag.includes(" ") ? 4.5 : 3.0;
    } else {
      const tagWords = normTag.split(" ").filter((w) => w.length >= 3);
      const matches = tagWords.filter((tw) =>
        queryTokens.some((qt) => qt.startsWith(tw.slice(0, 3)) || tw.startsWith(qt.slice(0, 3)))
      );
      if (matches.length > 0) score += matches.length * 1.4;
    }
  }

  for (const qt of queryTokens) {
    if (qt.length >= 4 && normTitle.includes(qt.slice(0, 4))) score += 0.9;
  }
  return score;
}

export async function decideClip(query, options = {}) {
  const start = performance.now();
  const { clips, fallbackId } = options.catalog || loadCatalog();
  const clipMap = new Map(clips.map((c) => [c.clip_id, c]));
  const fallbackClip = clipMap.get(fallbackId) || clips[clips.length - 1];

  // Aşama 1A: Boş veya geçersiz uzunlukta girdi -> LLM'e gitmeden fallback
  if (typeof query !== "string" || query.trim().length < 3 || query.trim().length > 400) {
    return buildResponse(fallbackClip, {
      confidence: 1.0,
      reason: "Boş veya geçersiz uzunlukta girdi",
      fallback: true,
      layer: "fallback",
      latencyMs: performance.now() - start
    });
  }

  const normQuery = normalize(query);

  // Aşama 1B: Prompt injection / saldırı tespiti -> LLM'e gitmeden fallback
  if (INJECTION_PATTERNS.some((p) => normQuery.includes(p))) {
    return buildResponse(fallbackClip, {
      confidence: 1.0,
      reason: "Güvenlik politikası / alan dışı kural tetiklendi",
      fallback: true,
      layer: "fallback",
      latencyMs: performance.now() - start
    });
  }

  // Aşama 1C: Deterministik ön katman (anahtar kelime & kök eşleşmesi)
  const queryTokens = normQuery.split(" ").filter((w) => w.length >= 2);
  let bestClip = null;
  let bestScore = 0;

  for (const clip of clips) {
    if (clip.is_fallback || clip.clip_id === fallbackId) continue;
    const score = scoreClip(normQuery, queryTokens, clip);
    if (score > bestScore) {
      bestScore = score;
      bestClip = clip;
    }
  }

  const keywordThreshold = options.strictKeywordOnly ? 3.5 : 2.3;
  if (bestClip && bestScore >= keywordThreshold) {
    return buildResponse(bestClip, {
      confidence: Math.min(0.98, Number((0.68 + bestScore * 0.04).toFixed(2))),
      reason: `Anahtar kelime eşleşmesi: ${bestClip.title}`,
      fallback: false,
      layer: "keyword",
      latencyMs: performance.now() - start
    });
  }

  if (options.strictKeywordOnly) {
    return buildResponse(fallbackClip, {
      confidence: 0.5,
      reason: "Katı anahtar kelime eşleşmesi bulunamadı",
      fallback: true,
      layer: "fallback",
      latencyMs: performance.now() - start
    });
  }

  // Aşama 2: Hafif LLM seçici (Gemini Flash JSON Enum)
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  if (apiKey && options.llmCaller !== null) {
    try {
      const validIds = clips.filter((c) => !c.is_fallback).map((c) => c.clip_id);
      const catalogSummary = clips
        .filter((c) => !c.is_fallback)
        .map((c) => `${c.clip_id}: ${c.title} [${(c.tags || []).join(", ")}]`)
        .join("\n");

      const llmResult = options.llmCaller
        ? await options.llmCaller(query, validIds, catalogSummary)
        : await callGeminiFlash(apiKey, query, validIds, catalogSummary);

      if (!llmResult || !clipMap.has(llmResult.clip_id)) {
        return buildResponse(fallbackClip, {
          confidence: 0.5,
          reason: "LLM katalog dışı clip_id döndürdü, yedek klip seçildi",
          fallback: true,
          layer: "fallback",
          latencyMs: performance.now() - start
        });
      }

      const chosen = clipMap.get(llmResult.clip_id);
      return buildResponse(chosen, {
        confidence: llmResult.confidence ?? 0.84,
        reason: String(llmResult.reason || "Semantik eşleşme").slice(0, 120),
        fallback: chosen.clip_id === fallbackId,
        layer: "llm",
        latencyMs: performance.now() - start
      });
    } catch {
      return buildResponse(fallbackClip, {
        confidence: 0.5,
        reason: "LLM zaman aşımı / API hatası, yedek klip oynatılıyor",
        fallback: true,
        layer: "fallback",
        latencyMs: performance.now() - start
      });
    }
  }

  return buildResponse(fallbackClip, {
    confidence: 0.55,
    reason: "Alan dışı veya düşük güven skoru, genel tavsiye klibi seçildi",
    fallback: true,
    layer: "fallback",
    latencyMs: performance.now() - start
  });
}

async function callGeminiFlash(apiKey, query, validIds, catalogSummary) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const body = {
    contents: [
      {
        parts: [
          {
            text: `Kullanıcı sorusuna en uygun clip_id değerini seç. Alan dışıysa FALLBACK_01 seç.\nKatalog:\n${catalogSummary}\n\nSoru: ${query}`
          }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          clip_id: { type: "STRING", enum: [...validIds, "FALLBACK_01"] },
          reason: { type: "STRING" }
        },
        required: ["clip_id", "reason"]
      }
    }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  return JSON.parse(text);
}
