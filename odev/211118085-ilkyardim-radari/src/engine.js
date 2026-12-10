// Karar motoru: "Üretme, seç!" (JEV System One tarzı)
// Çıktı daima catalog.json'daki bir clip_id'dir; içerik üretilmez.

import { guard } from './guard.js';
import { keywordMatch } from './keyword.js';

export const FALLBACK_ID = 'FALLBACK_112';

// Cevabın alabileceği TEK alanlar. İçerik (metin/ses/video) alanı yoktur: üretim yasağının sözleşmesi.
export const ALLOWED_KEYS = Object.freeze(new Set([
  'clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'tokens_in', 'tokens_out', 'cost_usd',
]));

export function createEngine({ catalog, llm = null, keywordOnly = false, timeoutMs = 4000, now = () => performance.now() }) {
  const byId = new Map(catalog.map((c) => [c.clip_id, c]));
  if (!byId.has(FALLBACK_ID)) throw new Error(`Katalogda ${FALLBACK_ID} yok`);

  function result(t0, fields) {
    const clip_id = byId.has(fields.clip_id) ? fields.clip_id : FALLBACK_ID;
    // Nesne sıfırdan kurulur; LLM'in döndürdüğü fazladan alanlar asla kopyalanmaz.
    return Object.freeze({
      clip_id,
      confidence: clip_id === FALLBACK_ID ? 0 : clamp01(fields.confidence ?? 0),
      reason: String(fields.reason ?? '').slice(0, 120),
      fallback: clip_id === FALLBACK_ID,
      layer: clip_id === FALLBACK_ID && fields.layer !== 'guard' ? 'fallback' : fields.layer,
      latency_ms: Math.round(now() - t0),
      tokens_in: fields.tokens_in ?? 0,
      tokens_out: fields.tokens_out ?? 0,
      cost_usd: fields.cost_usd ?? 0,
    });
  }

  async function decide(query) {
    const t0 = now();
    const q = typeof query === 'string' ? query : '';

    // Aşama 1a: guard (LLM'e gitmez)
    const blocked = guard(query);
    if (blocked) return result(t0, { clip_id: FALLBACK_ID, layer: 'guard', reason: `guard: ${blocked.reason}` });

    // Aşama 1b: keyword (LLM'e gitmez)
    const kw = keywordMatch(q, catalog);
    if (kw.decided) {
      return result(t0, { clip_id: kw.best.clip_id, confidence: kw.confidence, layer: 'keyword',
        reason: `anahtar kelime: ${kw.best.hits.slice(0, 3).join(', ')}` });
    }

    // Aşama 2: LLM seçici (yalnızca katalogdan seçer)
    if (keywordOnly) return result(t0, { clip_id: FALLBACK_ID, layer: 'fallback', reason: 'keyword eşleşmesi yok (yalnız-keyword modu)' });
    if (!llm) return result(t0, { clip_id: FALLBACK_ID, layer: 'fallback', reason: 'LLM yok' });
    try {
      const out = await withTimeout(llm(q, catalog), timeoutMs);
      if (!out || !byId.has(out.clip_id) || out.clip_id === FALLBACK_ID) {
        return result(t0, { ...usage(out), clip_id: FALLBACK_ID, layer: 'fallback', reason: `LLM geçersiz/NONE: ${out?.clip_id ?? 'boş'}` });
      }
      return result(t0, { ...usage(out), clip_id: out.clip_id, confidence: out.confidence, reason: out.reason, layer: 'llm' });
    } catch (e) {
      return result(t0, { clip_id: FALLBACK_ID, layer: 'fallback', reason: `LLM hatası: ${e.message}` });
    }
  }

  return { decide, catalog, byId };
}

function usage(out) {
  return { tokens_in: out?.tokens_in ?? 0, tokens_out: out?.tokens_out ?? 0, cost_usd: out?.cost_usd ?? 0 };
}

function clamp01(x) {
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}

function withTimeout(p, ms) {
  let timer;
  return Promise.race([
    Promise.resolve(p).finally(() => clearTimeout(timer)),
    new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timeout ${ms}ms`)), ms); }),
  ]);
}
