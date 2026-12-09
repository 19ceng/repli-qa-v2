// JEV System One karar motoru: deterministik ön katman + hafif LLM seçici + güvenli fallback.
// Motor hiçbir zaman içerik üretmez; yalnızca catalog.json içinden bir clip_id seçer.

const ZERO_USAGE = Object.freeze({ provider: null, model: null, input_tokens: 0, output_tokens: 0, cost_usd: 0 });

const now = () => performance.now();

function getClip(catalog, clipId) {
  return catalog.clips.find((c) => c.clip_id === clipId) ?? null;
}

// Tek çıkış noktası: cevap nesnesi yalnızca SPEC.md §5'teki alanlardan oluşur.
function respond(catalog, { clipId, layer, confidence, reason, t0, usage }) {
  const clip = getClip(catalog, clipId);
  return {
    clip_id: clip.clip_id,
    confidence,
    reason,
    fallback: clip.clip_id === catalog.fallback_clip_id,
    layer,
    latency_ms: Math.round((now() - t0) * 100) / 100,
    clip: structuredClone(clip),
    usage: { ...(usage ?? ZERO_USAGE) },
  };
}

function fallback(catalog, t0, reason) {
  return respond(catalog, { clipId: catalog.fallback_clip_id, layer: 'fallback', confidence: 1, reason, t0 });
}

export async function decide(query, { catalog } = {}) {
  const t0 = now();
  const text = typeof query === 'string' ? query.trim() : '';
  if (text.length < 2) return fallback(catalog, t0, 'Boş ya da çok kısa girdi: LLM\'e gidilmedi.');
  throw new Error('Bu davranış henüz uygulanmadı');
}
