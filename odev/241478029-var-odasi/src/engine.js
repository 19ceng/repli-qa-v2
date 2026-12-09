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

// LLM çıktısını doğrular: yalnızca katalogdaki bir clip_id kabul edilir, gerisi null.
function parseSelection(raw, catalog) {
  let out = raw;
  if (typeof out === 'string') {
    try { out = JSON.parse(out); } catch { return null; }
  }
  if (!out || typeof out !== 'object') return null;
  if (typeof out.clip_id !== 'string' || !getClip(catalog, out.clip_id)) return null;
  const confidence = Number.isFinite(out.confidence) ? Math.min(1, Math.max(0, out.confidence)) : 0.5;
  // Yalnızca üç alan okunur; LLM'in eklediği "answer", "clip" vb. alanlar burada düşer.
  return { clipId: out.clip_id, confidence, reason: sanitizeReason(out.reason) };
}

// reason, seçimin kısa gerekçesidir; cevap metnine dönüşmesin diye kırpılır ve temizlenir.
const REASON_MAX = 160;
function sanitizeReason(value) {
  const text = String(value ?? '').replace(/[<>`]/g, '').replace(/\s+/g, ' ').trim() || 'LLM seçimi';
  return text.length <= REASON_MAX ? text : `${text.slice(0, REASON_MAX - 1).trimEnd()}…`;
}

export async function decide(query, { catalog, llm } = {}) {
  const t0 = now();
  const text = typeof query === 'string' ? query.trim() : '';
  if (text.length < 2) return fallback(catalog, t0, 'Boş ya da çok kısa girdi: LLM\'e gidilmedi.');

  const raw = await llm({ query: text });
  const pick = parseSelection(raw, catalog);
  if (!pick) return fallback(catalog, t0, 'LLM katalog dışı ya da geçersiz bir clip_id döndürdü.');
  return respond(catalog, { ...pick, layer: 'llm', t0 });
}
