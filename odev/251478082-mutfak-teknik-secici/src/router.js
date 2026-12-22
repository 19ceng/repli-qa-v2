// JEV System One karar motoru: güvenlik kapısı → anahtar kelime → (belirsizse) LLM seçici → güvenli fallback.
import { gate } from './gate.js';
import { keywordDecision, MIN_SCORE } from './keyword.js';
import { NONE } from './llm.js';
import { buildResponse, findClip, clamp01 } from './contract.js';

const now = () => (globalThis.performance ? performance.now() : Date.now());

export function costUsd(usage, priceInPerM, priceOutPerM) {
  if (!usage || !(priceInPerM >= 0) || !(priceOutPerM >= 0) || priceInPerM === null) return null;
  return ((usage.prompt_tokens || 0) * priceInPerM + (usage.completion_tokens || 0) * priceOutPerM) / 1e6;
}

export async function decide(query, { catalog, llm = null, prices = {} } = {}) {
  const t0 = now();
  const done = (fields) => buildResponse(catalog, { ...fields, latencyMs: now() - t0 });
  const fallback = (reason) => done({ clipId: catalog.fallback_clip_id, confidence: 0, reason, fallback: true, layer: 'fallback' });

  // 1a) Güvenlik kapısı — boş, çok uzun, injection, zararlı, alan dışı: LLM'e GİTMEZ.
  const g = gate(query);
  if (g.blocked) return fallback(g.reason);

  // 1b) Açık anahtar kelime eşleşmesi.
  const kw = keywordDecision(g.normalized);
  if (kw.status === 'confident') {
    const conf = Math.min(0.97, 0.6 + 0.07 * kw.top.score + 0.05 * kw.margin);
    return done({ clipId: kw.top.clipId, confidence: conf, reason: `Anahtar kelime eşleşmesi (skor ${kw.top.score}, fark ${kw.margin}).`, fallback: false, layer: 'keyword' });
  }

  // 2) Belirsiz: hafif LLM yalnızca katalogdaki clip_id'lerden SEÇER.
  if (llm) {
    try {
      const pick = await llm(query, catalog);
      const usage = pick?.usage
        ? { prompt_tokens: pick.usage.prompt_tokens || 0, completion_tokens: pick.usage.completion_tokens || 0, model: pick.model || null,
            cost_usd: costUsd(pick.usage, prices.in, prices.out) }
        : null;
      if (!pick || pick.clip_id === NONE) return { ...fallback('LLM seçici katalogda uygun klip bulamadı (NONE).'), usage };
      const clip = findClip(catalog, pick.clip_id);
      if (!clip || clip.clip_id === catalog.fallback_clip_id) return { ...fallback(`LLM katalog dışı clip_id döndürdü; reddedildi.`), usage };
      return done({ clipId: clip.clip_id, confidence: clamp01(pick.confidence), reason: 'LLM seçici, katalog menüsünden bu klibi seçti.', fallback: false, layer: 'llm', usage });
    } catch (err) {
      const why = err?.name === 'AbortError' ? 'zaman aşımı' : 'API/JSON hatası';
      return fallback(`LLM seçici başarısız (${why}); güvenli fallback.`);
    }
  }

  // LLM yoksa (anahtar tanımsız): zayıf ama yeterli skor varsa düşük güvenle anahtar kelime, yoksa fallback.
  if (kw.status === 'ambiguous' && kw.top.score >= MIN_SCORE) {
    return done({ clipId: kw.top.clipId, confidence: 0.45, reason: `Belirsiz anahtar kelime eşleşmesi (skor ${kw.top.score}, fark ${kw.margin}); LLM kapalı.`, fallback: false, layer: 'keyword' });
  }
  return fallback('Kesin eşleşme yok ve LLM seçici kapalı; güvenli fallback.');
}
