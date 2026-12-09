// JEV System One karar motoru: deterministik ön katman + hafif LLM seçici + güvenli fallback.
// Motor hiçbir zaman içerik üretmez; yalnızca catalog.json içinden bir clip_id seçer.
import { prefilter } from './prefilter.js';
import { buildLlmRequest } from './prompt.js';
import { KEYWORD_MIN_SCORE, isClearWinner, scoreKeywords } from './keywords.js';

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
  // Yalnızca seçim alanları ve sağlayıcının ölçtüğü usage okunur; "answer", "clip" vb. burada düşer.
  return { clipId: out.clip_id, confidence, reason: sanitizeReason(out.reason), usage: sanitizeUsage(out.usage) };
}

// Ölçüm alanları sayısal olarak kopyalanır (metin taşıyamaz).
function sanitizeUsage(u) {
  if (!u || typeof u !== 'object') return undefined;
  const num = (v) => (Number.isFinite(v) ? v : 0);
  const str = (v) => (typeof v === 'string' ? v.slice(0, 80) : null);
  return { provider: str(u.provider), model: str(u.model), input_tokens: num(u.input_tokens), output_tokens: num(u.output_tokens), cost_usd: num(u.cost_usd) };
}

// reason, seçimin kısa gerekçesidir; cevap metnine dönüşmesin diye kırpılır ve temizlenir.
const REASON_MAX = 160;
function sanitizeReason(value) {
  const text = String(value ?? '').replace(/[<>`]/g, '').replace(/\s+/g, ' ').trim() || 'LLM seçimi';
  return text.length <= REASON_MAX ? text : `${text.slice(0, REASON_MAX - 1).trimEnd()}…`;
}

export const DEFAULT_TIMEOUT_MS = 2200;

class LlmTimeout extends Error {}

// LLM çağrısını süre sınırıyla yapar; süre dolunca isteği iptal eder (AbortSignal).
async function callWithTimeout(llm, request, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new LlmTimeout()); // önce zaman aşımı yarışı kazanmalı,
      controller.abort(); //       sonra asılı kalan istek iptal edilir.
    }, timeoutMs);
  });
  try {
    return await Promise.race([llm(request, { signal: controller.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function keywordAnswer(catalog, best, t0, confidence) {
  const shown = best.matched.slice(0, 3).map((k) => `"${k}"`).join(', ');
  return respond(catalog, { clipId: best.clipId, layer: 'keyword', confidence, reason: `Anahtar kelime eşleşti: ${shown}`, t0 });
}

// mode: 'jev' (ön katman + LLM, varsayılan) | 'keyword' (yalnızca ön katman; bonus kıyas için)
export async function decide(query, { catalog, llm = null, timeoutMs = DEFAULT_TIMEOUT_MS, mode = 'jev' } = {}) {
  const t0 = now();

  // Aşama 1: deterministik ön katman
  const pre = prefilter(query);
  if (pre.action === 'fallback') return fallback(catalog, t0, pre.reason);

  const ranked = scoreKeywords(pre.norm, catalog);
  if (isClearWinner(ranked)) {
    return keywordAnswer(catalog, ranked[0], t0, Math.min(0.95, 0.6 + 0.08 * ranked[0].score));
  }
  if (mode === 'keyword') {
    // LLM yok: belirsiz durumda en yüksek puanlı aday (yeterli puanı varsa), yoksa yedek klip.
    if (ranked[0]?.score >= KEYWORD_MIN_SCORE) return keywordAnswer(catalog, ranked[0], t0, 0.5);
    return fallback(catalog, t0, 'Anahtar kelime eşleşmesi yok: güvenli yedek klip.');
  }

  // Aşama 2: hafif LLM seçici
  if (typeof llm !== 'function') return fallback(catalog, t0, 'LLM yapılandırılmamış: güvenli yedek klip.');
  let raw;
  try {
    raw = await callWithTimeout(llm, buildLlmRequest(query.trim(), catalog), timeoutMs);
  } catch (err) {
    const why = err instanceof LlmTimeout ? `LLM zaman aşımı (${timeoutMs} ms)` : 'LLM hatası';
    return fallback(catalog, t0, `${why}: güvenli yedek klip.`);
  }
  const pick = parseSelection(raw, catalog);
  if (!pick) return fallback(catalog, t0, 'LLM katalog dışı ya da geçersiz bir clip_id döndürdü.');
  return respond(catalog, { ...pick, layer: 'llm', t0 });
}
