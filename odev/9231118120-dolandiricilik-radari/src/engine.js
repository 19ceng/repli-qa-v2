// Decision engine (JEV System One): pick ONE clip from the catalog, never generate an answer.
// Layers: deterministic pre-layer -> keyword layer -> light LLM selector -> safe fallback.
import { guard } from './prelayer.js';

const DEFAULT_TIMEOUT_MS = 2000;

export function createEngine({ catalog, selector = null, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const clips = catalog.clips;
  const byId = new Map(clips.map((c) => [c.clip_id, c]));
  const fallbackId = catalog.fallback_clip_id || 'FALLBACK_01';
  if (!byId.has(fallbackId)) throw new Error(`catalog has no fallback clip ${fallbackId}`);

  // What the LLM is allowed to see: clip_id + title + tags. Nothing else.
  const options = clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));

  function respond(t0, clip_id, { layer, reason, confidence, fallback = false, usage = null }) {
    return {
      clip_id,
      confidence,
      reason,
      fallback,
      layer,
      latency_ms: Math.round(performance.now() - t0),
      clip: byId.get(clip_id),
      usage: usage || { input_tokens: 0, output_tokens: 0, cost_usd: 0 },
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
    return askLlm(t0, String(query).trim());
  }

  return { decide, options };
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
