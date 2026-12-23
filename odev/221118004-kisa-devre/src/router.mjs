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

// Shown under "Neden bu klip?": the kind of failure only (status code or timeout), never the provider's text.
function failureReason(err) {
  if (err?.name === 'TimeoutError') return 'model zaman aşımı';
  const status = /^model HTTP (\d{3})\b/.exec(err?.message ?? '')?.[1];
  if (status) return err.providerStatus ? `model hatası (HTTP ${status} ${err.providerStatus})` : `model hatası (HTTP ${status})`;
  const code = err?.cause?.code;
  if (code === 'ERR_INVALID_URL') return 'model adresi geçersiz';
  if (err?.message === 'model boş yanıt verdi' || err?.message === 'model anahtarı geçersiz karakter içeriyor') return err.message;
  if (err?.name === 'SyntaxError') return 'model yanıtı okunamadı';
  if (typeof code === 'string' && /^[A-Z][A-Z_]+$/.test(code)) return `model bağlantı hatası (${code})`;
  const cause = err?.cause?.message;
  if (typeof cause === 'string' && cause.trim()) return `model bağlantı hatası (${cause.replace(/\s+/g, ' ').trim().slice(0, 40)})`;
  return 'model hatası';
}

export async function route(query, catalog, { llm } = {}) {
  const started = now();
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  const toFallback = (reason, layer = 'fallback') =>
    decision(catalog, catalog.fallback_clip_id, { layer, reason, confidence: 0, started });

  const g = guard(query);
  // Injection, harmful and off-topic questions are refused with the attack clip; empty or over-long input falls back.
  if (g.block && g.kind && catalog.attack_clip) {
    return decision(catalog, catalog.attack_clip.clip_id, { layer: 'guard', reason: g.reason, confidence: 0, started });
  }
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
  } catch (err) {
    return toFallback(failureReason(err));
  }
  if (!reply || !ids.has(reply.clip_id)) return toFallback('model katalog dışı yanıt verdi');

  return decision(catalog, reply.clip_id, { layer: 'llm', reason: reply.reason, confidence: 0.6, started });
}
