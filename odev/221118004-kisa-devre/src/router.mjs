// Decision engine: picks one clip from catalog.json; never produces an answer itself.
import { guard } from './guard.mjs';
import { dangerPick, keywordPick } from './rules.mjs';

const now = () => performance.now();

function decision(catalog, clipId, { layer, reason, confidence, started }) {
  const fallback = clipId === catalog.fallback_clip_id;
  // A warning clip is always followed by the safety clip the catalog names for it.
  const next = catalog.clips.find((c) => c.clip_id === clipId)?.then_clip_id ?? null;
  return {
    clip_id: clipId,
    next_clip_id: next,
    confidence,
    reason: String(reason ?? '').slice(0, 120),
    fallback,
    layer,
    latency_ms: Math.round(now() - started),
  };
}

function parseModelReply(text) {
  try {
    const obj = JSON.parse(text);
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

export async function route(query, catalog, { llm } = {}) {
  const started = now();
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  const toFallback = (reason, layer = 'fallback') =>
    decision(catalog, catalog.fallback_clip_id, { layer, reason, confidence: 0, started });

  const g = guard(query);
  if (g.block) return toFallback(g.reason, 'guard');
  const text = query.trim();

  const danger = dangerPick(g.toks);
  if (danger && ids.has(danger)) {
    return decision(catalog, danger, { layer: 'keyword', reason: 'tehlikeli eylem: önce uyarı, sonra güvenlik', confidence: 0.95, started });
  }

  const picked = keywordPick(g.toks);
  if (picked && ids.has(picked)) {
    return decision(catalog, picked, { layer: 'keyword', reason: 'anahtar kelime eşleşti', confidence: 0.9, started });
  }

  // One word ("akım", "voltaj") names a topic but asks nothing; the model would only guess.
  if (g.toks.length < 2) return toFallback('soru tek kelime, modele gönderilmedi');
  if (!llm) return toFallback('model yok');

  let reply;
  try {
    reply = parseModelReply(await llm({ query: text, catalog }));
  } catch {
    return toFallback('model hatası');
  }
  if (!reply || !ids.has(reply.clip_id)) return toFallback('model katalog dışı yanıt verdi');

  return decision(catalog, reply.clip_id, { layer: 'llm', reason: reply.reason, confidence: 0.6, started });
}
