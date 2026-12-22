// Cevap sözleşmesi: cevap nesnesinde katalog dışı içerik alanı YOKTUR.
// Oynatılan her şey catalog.json'daki bir kayıttır (`clip`), geri kalanı karar meta verisidir.
export const RESPONSE_KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'usage', 'clip'];
export const LAYERS = ['keyword', 'llm', 'fallback'];
export const MAX_REASON = 160;

export function findClip(catalog, clipId) {
  return catalog.clips.find((c) => c.clip_id === clipId) || null;
}

export function cleanReason(text) {
  return String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_REASON) || 'Gerekçe yok.';
}

export function clamp01(x) {
  return typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

export function buildResponse(catalog, { clipId, confidence, reason, fallback, layer, latencyMs, usage = null }) {
  const clip = findClip(catalog, clipId);
  if (!clip) throw new Error(`catalog dışı clip_id: ${clipId}`);
  if (!LAYERS.includes(layer)) throw new Error(`geçersiz layer: ${layer}`);
  return {
    clip_id: clip.clip_id,
    confidence: Math.round(clamp01(confidence) * 100) / 100,
    reason: cleanReason(reason),
    fallback: Boolean(fallback),
    layer,
    latency_ms: Math.round(latencyMs * 10) / 10,
    usage,
    clip, // catalog.json kaydının kendisi — kopyalanmaz, türetilmez, üretilmez.
  };
}
