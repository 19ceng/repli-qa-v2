// Karar motoru: soru -> katalogdaki tek bir clip_id. İçerik ÜRETMEZ.
// TDD: davranışlar önce tests/decide.test.js içinde yazılır, kod sonra gelir.

const clamp01 = (x) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

// Sözleşme (SPEC.md §4): cevap TAM OLARAK bu 6 alandır; başka alan kopyalanmaz.
function respond(catalog, { clip_id, confidence, reason, layer }, t0) {
  return {
    clip_id,
    confidence: clamp01(confidence),
    reason: String(reason ?? '').slice(0, 200),
    fallback: clip_id === catalog.fallback_clip_id,
    layer,
    latency_ms: Math.max(0, Math.round(performance.now() - t0)),
  };
}

export async function decide(query, { catalog, llm } = {}) {
  const t0 = performance.now();
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  const fallback = (reason) =>
    respond(catalog, { clip_id: catalog.fallback_clip_id, confidence: 0, reason, layer: 'fallback' }, t0);

  if (typeof query !== 'string' || query.trim() === '') return fallback('Boş soru');

  let out;
  try {
    out = await llm(query, catalog);
  } catch {
    return fallback('LLM hatası');
  }
  if (!out || !ids.has(out.clip_id)) return fallback('LLM katalog dışı ID döndürdü');
  if (out.clip_id === catalog.fallback_clip_id) return fallback(out.reason || 'LLM uygun klip bulamadı');
  return respond(catalog, { clip_id: out.clip_id, confidence: out.confidence, reason: out.reason, layer: 'llm' }, t0);
}
