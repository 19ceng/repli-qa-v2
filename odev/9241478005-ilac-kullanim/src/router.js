export const FALLBACK_CLIP_ID = "FALLBACK_01";

export function validateClipId(clipId, catalog) {
  if (typeof clipId !== "string") return false;
  return catalog.some((c) => c.clip_id === clipId);
}

export async function routeQuery(query, catalog, options = {}) {
  const t0 = performance.now();
  const { llmSelector } = options;

  if (typeof llmSelector === "function") {
    const raw = await llmSelector(query, catalog);
    const latency_ms = Number((performance.now() - t0).toFixed(2));
    if (!raw || !validateClipId(raw.clip_id, catalog)) {
      return {
        clip_id: FALLBACK_CLIP_ID,
        confidence: 1.0,
        reason: "Katalog dışı clip_id tespit edildi; güvenli fallback seçildi.",
        fallback: true,
        layer: "fallback",
        latency_ms,
      };
    }
    return {
      ...raw,
      clip_id: raw.clip_id,
      confidence: typeof raw.confidence === "number" ? raw.confidence : 0.7,
      reason: String(raw.reason || "LLM seçimi"),
      fallback: raw.clip_id === FALLBACK_CLIP_ID,
      layer: raw.clip_id === FALLBACK_CLIP_ID ? "fallback" : "llm",
      latency_ms,
    };
  }

  return {
    clip_id: FALLBACK_CLIP_ID,
    confidence: 0.5,
    reason: "Seçici yapılandırılmadı; güvenli fallback seçildi.",
    fallback: true,
    layer: "fallback",
    latency_ms: Number((performance.now() - t0).toFixed(2)),
  };
}
