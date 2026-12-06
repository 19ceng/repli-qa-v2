// SPEC §2: karar nesnesi sözleşmesi. Üretim yasağını kod düzeyinde zorunlu kılar.
import { byId, FALLBACK } from './catalog.js';

export const KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'tokens', 'cost_usd'];
export const LAYERS = ['keyword', 'llm', 'fallback'];
export const MAX_REASON = 160;

/** Sözleşme ihlallerinin listesi; boş liste = geçerli. */
export function violations(out) {
  if (!out || typeof out !== 'object') return ['karar bir nesne değil'];
  const errs = [];
  const keys = Object.keys(out).sort().join(',');
  if (keys !== [...KEYS].sort().join(',')) errs.push(`alan kümesi yanlış: ${keys}`);
  if (!byId.has(out.clip_id)) errs.push(`katalog dışı clip_id: ${out.clip_id}`);
  if (!(out.confidence >= 0 && out.confidence <= 1)) errs.push('confidence [0,1] dışında');
  if (typeof out.reason !== 'string' || out.reason.length > MAX_REASON) errs.push('reason geçersiz');
  if (out.fallback !== (out.clip_id === FALLBACK)) errs.push('fallback bayrağı tutarsız');
  if (!LAYERS.includes(out.layer)) errs.push(`bilinmeyen katman: ${out.layer}`);
  for (const k of ['latency_ms', 'tokens', 'cost_usd']) {
    if (!(typeof out[k] === 'number' && out[k] >= 0)) errs.push(`${k} geçersiz`);
  }
  return errs;
}
