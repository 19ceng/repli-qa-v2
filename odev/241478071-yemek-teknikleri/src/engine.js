// Karar motoru: prefilter -> keyword -> (LLM seçici) -> güvenli fallback.
// ÜRETİM YOK: dönen her şey catalog.json'daki bir kayıttır; LLM yalnızca clip_id SEÇER.
import { prefilter } from './prefilter.js';
import { buildIndex, rank } from './keyword.js';

export const ALLOWED_RESULT_KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'clip', 'usage'];

export const DEFAULTS = {
  strongScore: 1,    // keyword katmanı tek başına karar verir: skor >= 1 ...
  strongMargin: 0.5, // ... ve ikinciye farkı >= 0.5
  llmTimeoutMs: 2000,
};

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

/**
 * @param {object} opts
 * @param {object[]} opts.catalog
 * @param {{select:(q:string,c:{clip_id:string,title:string,tags:string[]}[])=>Promise<any>}|null} [opts.llm]
 */
export function createEngine({ catalog, llm = null, thresholds = {}, now = () => performance.now() }) {
  const cfg = { ...DEFAULTS, ...thresholds };
  const fallbackClip = catalog.find((c) => c.is_fallback);
  if (!fallbackClip) throw new Error('catalog.json içinde is_fallback:true klip yok');
  const byId = new Map(catalog.map((c) => [c.clip_id, c]));
  const selectable = catalog.filter((c) => !c.is_fallback);
  const selectableIds = new Set(selectable.map((c) => c.clip_id));
  const index = buildIndex(catalog);
  const candidates = selectable.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));

  async function decide(question) {
    const t0 = now();
    const done = (clip_id, confidence, reason, layer, usage) => ({
      clip_id,
      confidence,
      reason: String(reason).slice(0, 160),
      fallback: layer === 'fallback',
      layer,
      latency_ms: Math.round(now() - t0),
      clip: byId.get(clip_id),
      ...(usage ? { usage } : {}),
    });
    const toFallback = (reason, usage) => done(fallbackClip.clip_id, 0, reason, 'fallback', usage);

    // Aşama 1: deterministik ön katman
    const pre = prefilter(question);
    if (pre) return toFallback(pre.code + ': ' + pre.reason);

    // Aşama 1b: açık anahtar kelime eşleşmesi
    const ranked = rank(question, index);
    const [best, second] = ranked;
    const margin = best.score - (second?.score ?? 0);
    const kwResult = (conf) =>
      done(best.clip_id, conf, 'etiket eşleşti: ' + best.matched.join(', '), 'keyword');

    if (best.score >= cfg.strongScore && margin >= cfg.strongMargin) {
      return kwResult(Math.min(0.95, 0.6 + 0.2 * best.score));
    }

    // Aşama 2: hafif LLM seçici (yalnızca clip_id seçer)
    if (llm) {
      let out;
      try {
        out = await withTimeout(llm.select(question, candidates), cfg.llmTimeoutMs);
      } catch (e) {
        return toFallback('llm_error: ' + (e?.message || 'bilinmiyor'));
      }
      const usage = out?.usage;
      const id = out?.clip_id;
      if (id === 'NONE') return toFallback('llm_none: uygun klip yok', usage);
      if (typeof id !== 'string' || !selectableIds.has(id)) {
        return toFallback('invalid_clip_id: katalogda yok', usage);
      }
      const conf = typeof out.confidence === 'number' ? Math.max(0, Math.min(1, out.confidence)) : 0.5;
      return done(id, conf, typeof out.reason === 'string' ? out.reason : 'llm seçimi', 'llm', usage);
    }

    // LLM yok (çevrimdışı mod): sadece net bir üstünlük varsa keyword, değilse fallback
    if (best.score > 0 && margin > 0) return kwResult(Math.min(0.7, 0.4 + 0.2 * best.score));
    return toFallback(best.score > 0 ? 'belirsiz: eşit skorlu klipler' : 'eşleşme yok');
  }

  return { decide, fallbackClipId: fallbackClip.clip_id, catalog };
}
