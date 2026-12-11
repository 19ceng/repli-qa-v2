// Decision engine (JEV System One): pick ONE clip from the catalog, never generate an answer.
// Layers: deterministic pre-layer -> keyword layer -> light LLM selector -> safe fallback.
import { guard } from './prelayer.js';
import { keywordDecision } from './keyword.js';

const DEFAULT_TIMEOUT_MS = 2000;

// mode: 'jev' (keyword + LLM, default) or 'keyword' (keyword only, for the router comparison).
export function createEngine({ catalog, selector = null, timeoutMs = DEFAULT_TIMEOUT_MS, mode = 'jev' } = {}) {
  const clips = catalog.clips;
  const byId = new Map(clips.map((c) => [c.clip_id, c]));
  const fallbackId = catalog.fallback_clip_id || 'FALLBACK_01';
  if (!byId.has(fallbackId)) throw new Error(`catalog has no fallback clip ${fallbackId}`);

  // What the LLM is allowed to see: clip_id + title + tags. Nothing else.
  const options = clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));

  function respond(t0, clip_id, { layer, reason, confidence, fallback = false, usage = null }) {
    // Whitelisted keys only: the played clip is a copy of the catalog record, never LLM text.
    return {
      clip_id,
      confidence,
      reason: shortReason(reason),
      fallback,
      layer,
      latency_ms: Math.round(performance.now() - t0),
      clip: structuredClone(byId.get(clip_id)),
      usage: cleanUsage(usage),
    };
  }

  const toFallback = (t0, reason, confidence = 1, usage = null) =>
    respond(t0, fallbackId, { layer: 'fallback', reason, confidence, fallback: true, usage });

  async function askLlm(t0, query) {
    if (!selector) return toFallback(t0, 'LLM yapılandırılmamış, güvenli klip', 0);
    let out;
    try {
      out = await withTimeout(selector({ query, options }), timeoutMs);
    } catch (err) {
      const why = err && err.name === 'TimeoutError' ? 'LLM zaman aşımı' : 'LLM hatası';
      return toFallback(t0, `${why}, güvenli klip`, 0);
    }
    const id = out && typeof out === 'object' ? out.clip_id : undefined;
    const usage = out && typeof out === 'object' ? out.usage : null;
    if (typeof id !== 'string' || !byId.has(id)) {
      return toFallback(t0, 'LLM katalog dışı clip_id döndürdü, güvenli klip', 0, usage);
    }
    if (id === fallbackId) return toFallback(t0, 'LLM: soru alan dışı', 0.7, usage);
    return respond(t0, id, { layer: 'llm', reason: String(out.reason || 'LLM seçimi'), confidence: 0.7, usage });
  }

  async function decide(query) {
    const t0 = performance.now();
    const blocked = guard(query);
    if (blocked) return toFallback(t0, blocked.reason, 1);
    const q = String(query).trim();

    const kw = keywordDecision(q, clips, { strict: mode !== 'keyword' });
    if (kw) return respond(t0, kw.clip_id, { layer: 'keyword', reason: kw.reason, confidence: kw.confidence });
    if (mode === 'keyword') return toFallback(t0, 'Anahtar kelime eşleşmesi yok', 0.5);

    return askLlm(t0, q);
  }

  return { decide, options };
}

const REASON_MAX = 120;

function shortReason(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > REASON_MAX ? `${s.slice(0, REASON_MAX - 1)}…` : s;
}

function cleanUsage(u) {
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    input_tokens: num(u?.input_tokens),
    output_tokens: num(u?.output_tokens),
    cost_usd: num(u?.cost_usd),
  };
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error(`timeout after ${ms} ms`);
      e.name = 'TimeoutError';
      reject(e);
    }, ms);
  });
  return Promise.race([Promise.resolve().then(() => promise), timeout]).finally(() => clearTimeout(timer));
}
