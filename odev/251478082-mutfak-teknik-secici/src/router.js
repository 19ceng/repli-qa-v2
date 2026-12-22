// v2 (TDD davranış 2): güvenlik kapısı LLM'den önce çalışır; boş girdi LLM'e gitmez.
import { gate } from './gate.js';
const NONE = 'NONE';
const now = () => performance.now();

export async function decide(query, { catalog, llm = null } = {}) {
  const t0 = now();
  const out = (clip, f) => ({
    clip_id: clip.clip_id, confidence: f.confidence, reason: f.reason, fallback: f.fallback, layer: f.layer,
    latency_ms: now() - t0,
    clip: { ...clip, embed_url: `https://www.youtube.com/embed/${clip.video_id}?start=${clip.start_s}&end=${clip.end_s}` },
  });
  const fbClip = catalog.clips.find((c) => c.clip_id === catalog.fallback_clip_id);
  const fallback = (reason) => out(fbClip, { confidence: 0, reason, fallback: true, layer: 'fallback' });
  const g = gate(query);
  if (g.blocked) return fallback(g.reason);
  if (!llm) return fallback('LLM seçici kapalı.');
  try {
    const pick = await llm(query, catalog);
    const clip = pick && pick.clip_id !== NONE ? catalog.clips.find((c) => c.clip_id === pick.clip_id) : null;
    if (!clip || clip.clip_id === catalog.fallback_clip_id) return fallback('LLM katalog dışı clip_id döndürdü; reddedildi.');
    return out(clip, { confidence: pick.confidence, reason: 'LLM seçici bu klibi seçti.', fallback: false, layer: 'llm' });
  } catch {
    return fallback('LLM seçici başarısız; güvenli fallback.');
  }
}
