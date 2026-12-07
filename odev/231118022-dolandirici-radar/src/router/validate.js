// LLM'den gelen (veya hatali) bir secimi katalog karsisinda dogrular.
// Katalogda olmayan / eksik bir clip_id asla disariya sizmaz; guvenli fallback'e duser.

function findFallback(catalog) {
  const fb = catalog.clips.find((c) => c.is_fallback);
  if (!fb) throw new Error("Katalogda is_fallback:true isaretli bir klip yok.");
  return fb;
}

/**
 * @param {{clip_id?: string, confidence?: number, reason?: string}|null} raw
 * @param {{clips: Array}} catalog
 * @param {{layer?: string}} [opts]
 */
export function validateClip(raw, catalog, { layer = "llm" } = {}) {
  const fallback = findFallback(catalog);
  const exists = raw && catalog.clips.some((c) => c.clip_id === raw.clip_id);

  if (!exists) {
    return {
      clip_id: fallback.clip_id,
      confidence: 1,
      reason: raw?.clip_id
        ? `Gecersiz clip_id ('${raw.clip_id}') katalogda yok; guvenli fallback.`
        : "LLM gecerli bir clip_id dondurmedi; guvenli fallback.",
      fallback: true,
      layer: "fallback",
    };
  }

  return {
    clip_id: raw.clip_id,
    confidence: typeof raw.confidence === "number" ? raw.confidence : 0.5,
    reason: raw.reason ?? "",
    fallback: false,
    layer,
  };
}
