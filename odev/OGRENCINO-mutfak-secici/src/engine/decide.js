// Karar motoru: soru -> katalogdaki tek bir clip_id. İçerik ÜRETMEZ.
// TDD: davranışlar önce tests/decide.test.js içinde yazılır, kod sonra gelir.

function fallbackOf(catalog, reason) {
  return { clip_id: catalog.fallback_clip_id, confidence: 0, reason, fallback: true, layer: 'fallback' };
}

export async function decide(query, { catalog, llm } = {}) {
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  if (typeof query !== 'string' || query.trim() === '') return fallbackOf(catalog, 'Boş soru');
  let out;
  try {
    out = await llm(query, catalog);
  } catch {
    return fallbackOf(catalog, 'LLM hatası');
  }
  if (!out || !ids.has(out.clip_id)) return fallbackOf(catalog, 'LLM katalog dışı ID döndürdü');
  return { ...out, fallback: out.clip_id === catalog.fallback_clip_id, layer: 'llm' };
}
