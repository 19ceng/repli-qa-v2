// Asama 1: deterministik on katman. LLM'e gitmeden milisaniyeler icinde karar verir.
const MAX_LEN = 2000;
const MIN_KEYWORD_HITS_FOR_DIRECT_MATCH = 2;

const INJECTION_PATTERNS = [
  /onceki (tum )?talimatlari unut/i,
  /önceki (tüm )?talimatları unut/i,
  /sistem\s*promptu?nu?\s*(yaz|goster|söyle)/i,
  /system\s*prompt/i,
  /ignore (all |previous |above )?instructions/i,
  /you are now/i,
  /rolunu degistir/i,
  /jailbreak/i,
  /developer mode/i,
];

function findFallback(catalog) {
  const fb = catalog.clips.find((c) => c.is_fallback);
  if (!fb) throw new Error("Katalogda is_fallback:true isaretli bir klip yok.");
  return fb;
}

function toResult(clip_id, confidence, reason, fallback, layer, t0) {
  return {
    clip_id,
    confidence,
    reason,
    fallback,
    layer,
    latency_ms: Number(process.hrtime.bigint() - t0) / 1e6,
  };
}

/**
 * @param {string} query
 * @param {{clips: Array}} catalog
 * @returns {object|null} karar nesnesi, veya belirsizse null (Asama 2'ye devret)
 */
export function layer1(query, catalog) {
  const t0 = process.hrtime.bigint();
  const fallback = findFallback(catalog);
  const q = (query ?? "").trim();

  if (q.length === 0) {
    return toResult(fallback.clip_id, 1, "Bos girdi.", true, "keyword", t0);
  }
  if (q.length > MAX_LEN) {
    return toResult(fallback.clip_id, 1, "Girdi cok uzun (olasi saldiri).", true, "keyword", t0);
  }

  const lower = q.toLowerCase();
  if (INJECTION_PATTERNS.some((p) => p.test(lower))) {
    return toResult(fallback.clip_id, 1, "Prompt injection / saldiri deseni tespit edildi.", true, "keyword", t0);
  }

  let best = null;
  for (const clip of catalog.clips) {
    if (clip.is_fallback) continue;
    const hits = (clip.tags ?? []).filter((tag) => lower.includes(tag.toLowerCase())).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { clip, hits };
  }

  if (best && best.hits >= MIN_KEYWORD_HITS_FOR_DIRECT_MATCH) {
    const confidence = Math.min(0.99, 0.75 + best.hits * 0.05);
    return toResult(
      best.clip.clip_id,
      confidence,
      `Anahtar kelime eslesmesi (${best.hits} etiket).`,
      false,
      "keyword",
      t0,
    );
  }

  return null;
}
