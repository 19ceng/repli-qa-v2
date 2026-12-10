// JEV System One karar motoru — ilkyardim112

export function createRouter({ catalog, llm }) {
  const fallbackId = catalog.fallback_clip_id;
  const ids = new Set(catalog.clips.map((c) => c.clip_id));

  function result(t0, clip_id, confidence, reason, layer) {
    const fallback = clip_id === fallbackId;
    return { clip_id, confidence, reason, fallback, layer: fallback ? "fallback" : layer, latency_ms: performance.now() - t0 };
  }

  return {
    async route(question) {
      const t0 = performance.now();
      const q = typeof question === "string" ? question.trim() : "";
      if (q.length < 2) return result(t0, fallbackId, 1, "Boş veya çok kısa girdi", "fallback");
      const reply = await llm(q, catalog.clips);
      if (!ids.has(reply.clip_id)) {
        return result(t0, fallbackId, 0, `LLM katalog dışı id döndürdü (${String(reply.clip_id).slice(0, 40)})`, "fallback");
      }
      return { ...reply, ...result(t0, reply.clip_id, reply.confidence, reply.reason, "llm") };
    },
  };
}
