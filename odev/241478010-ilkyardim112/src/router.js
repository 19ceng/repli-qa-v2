// JEV System One karar motoru — ilkyardim112

export function createRouter({ catalog, llm }) {
  const fallbackId = catalog.fallback_clip_id;
  const ids = new Set(catalog.clips.map((c) => c.clip_id));

  // Cevap nesnesi YALNIZCA bu alanları taşır (üretim yasağı): içerik istemcide catalog.json'dan id ile bulunur.
  function result(t0, clip_id, confidence, reason, layer, usage = null) {
    const fallback = clip_id === fallbackId;
    return {
      clip_id,
      confidence: Math.max(0, Math.min(1, Number(confidence) || 0)),
      reason: String(reason ?? "").slice(0, 160),
      fallback,
      layer: fallback ? "fallback" : layer,
      latency_ms: Math.round((performance.now() - t0) * 100) / 100,
      tokens: { input: usage?.input ?? 0, output: usage?.output ?? 0 },
      cost_usd: usage?.cost_usd ?? 0,
    };
  }

  return {
    async route(question) {
      const t0 = performance.now();
      const q = typeof question === "string" ? question.trim() : "";
      if (q.length < 2) return result(t0, fallbackId, 1, "Boş veya çok kısa girdi", "fallback");
      const reply = await llm(q, catalog.clips);
      if (!ids.has(reply.clip_id)) {
        return result(t0, fallbackId, 0, `LLM katalog dışı id döndürdü (${String(reply.clip_id).slice(0, 40)})`, "fallback", reply.usage);
      }
      return result(t0, reply.clip_id, reply.confidence, reply.reason, "llm", reply.usage);
    },
  };
}
