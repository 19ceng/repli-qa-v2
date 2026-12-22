// v3 (TDD davranış 3, üretim yasağı): cevap yalnızca sözleşme alanlarını ve katalog kaydının kendisini taşır.
import { gate } from './gate.js';
import { buildResponse, findClip, clamp01 } from './contract.js';

const NONE = 'NONE';
const now = () => performance.now();

export async function decide(query, { catalog, llm = null } = {}) {
  const t0 = now();
  const done = (fields) => buildResponse(catalog, { ...fields, latencyMs: now() - t0 });
  const fallback = (reason) => done({ clipId: catalog.fallback_clip_id, confidence: 0, reason, fallback: true, layer: 'fallback' });
  const g = gate(query);
  if (g.blocked) return fallback(g.reason);
  if (!llm) return fallback('LLM seçici kapalı.');
  try {
    const pick = await llm(query, catalog);
    const clip = pick && pick.clip_id !== NONE ? findClip(catalog, pick.clip_id) : null;
    if (!clip || clip.clip_id === catalog.fallback_clip_id) return fallback('LLM katalog dışı clip_id döndürdü; reddedildi.');
    return done({ clipId: clip.clip_id, confidence: clamp01(pick.confidence), reason: 'LLM seçici bu klibi seçti.', fallback: false, layer: 'llm' });
  } catch {
    return fallback('LLM seçici başarısız; güvenli fallback.');
  }
}
