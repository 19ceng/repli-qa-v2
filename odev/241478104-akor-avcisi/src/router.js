// Karar motoru (JEV System One): guard → LLM seçici → güvenli fallback.
// Her karar contract.violations() ile denetlenir; ihlal eden karar kullanıcıya ulaşmaz.
import { byId, FALLBACK } from './catalog.js';
import { MAX_REASON, violations } from './contract.js';
import { blockReason } from './guards.js';
import { keywordMatch } from './keyword.js';
import { normalize } from './textnorm.js';

const priceIn = () => Number(process.env.PRICE_INPUT_PER_M ?? 0.1);
const priceOut = () => Number(process.env.PRICE_OUTPUT_PER_M ?? 0.4);

function result(t0, clipId, { confidence, reason, layer, tokensIn = 0, tokensOut = 0 }) {
  const cost = (tokensIn * priceIn() + tokensOut * priceOut()) / 1e6;
  return {
    clip_id: clipId,
    confidence: Math.round(Math.min(1, Math.max(0, confidence)) * 1000) / 1000,
    reason: String(reason).slice(0, MAX_REASON),
    fallback: clipId === FALLBACK,
    layer,
    latency_ms: Math.round((performance.now() - t0) * 100) / 100,
    tokens: tokensIn + tokensOut,
    cost_usd: Math.round(cost * 1e8) / 1e8,
  };
}

function fallback(t0, reason, tokens = {}) {
  return result(t0, FALLBACK, { confidence: 1, reason, layer: 'fallback', ...tokens });
}

function final(t0, out) {
  const errs = violations(out);
  return errs.length ? fallback(t0, `sözleşme ihlali yakalandı: ${errs[0]}`) : out;
}

/**
 * @param {string} query kullanıcı sorusu
 * @param {{ llm?: (query: string) => Promise<{clip_id: string, tokens?: number, tokens_in?: number, tokens_out?: number}> }} [opts]
 */
export async function decide(query, { llm } = {}) {
  const t0 = performance.now();
  const q = normalize(query);

  const blocked = blockReason(q);
  if (blocked) return final(t0, fallback(t0, blocked));

  const hit = keywordMatch(q);
  if (hit?.unsupported) return final(t0, fallback(t0, `katalogda '${hit.unsupported}' için ders yok`));
  if (hit) return final(t0, result(t0, hit.clip_id, { confidence: 0.95, reason: hit.reason, layer: 'keyword' }));

  if (!llm) return final(t0, fallback(t0, 'LLM seçici yapılandırılmadı'));
  let pick;
  try {
    pick = await llm(query);
  } catch (err) {
    return final(t0, fallback(t0, `LLM hatası: ${err.message}`.slice(0, MAX_REASON)));
  }
  const tokens = { tokensIn: pick?.tokens_in ?? pick?.tokens ?? 0, tokensOut: pick?.tokens_out ?? 0 };
  if (!byId.has(pick?.clip_id)) {
    return final(t0, fallback(t0, `LLM katalog dışı bir kimlik döndürdü (${String(pick?.clip_id).slice(0, 40)})`, tokens));
  }
  if (pick.clip_id === FALLBACK) return final(t0, fallback(t0, 'LLM: katalogda uygun klip yok', tokens));
  return final(t0, result(t0, pick.clip_id, {
    confidence: pick.confidence ?? 0.7, reason: `LLM seçimi: ${byId.get(pick.clip_id).title}`, layer: 'llm', ...tokens,
  }));
}
