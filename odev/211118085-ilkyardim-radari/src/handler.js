// Ortak HTTP mantığı: Vercel fonksiyonu (api/decide.js) ve yerel dev sunucusu bunu kullanır.
// Kural: bu fonksiyon ASLA exception fırlatmaz; her durumda SPEC §3 sözleşmesine uyan bir cevap döner.
import { createEngine, FALLBACK_ID } from './engine.js';
import { createGeminiSelector, DEFAULT_MODEL } from './llm_gemini.js';
import { loadCatalog } from './load_catalog.js';

let cached = null;

export function resetEngine() { cached = null; }

export function getEngine(env = process.env, opts = {}) {
  if (cached) return cached;
  const { catalog, source } = opts.root ? loadCatalog(opts.root, opts) : loadCatalog();
  let llm = null;
  if (env.GEMINI_API_KEY) {
    llm = createGeminiSelector({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || DEFAULT_MODEL });
  }
  cached = { engine: createEngine({ catalog, llm, timeoutMs: Number(env.LLM_TIMEOUT_MS || 4000) }), source, llm: !!llm };
  return cached;
}

export async function handleDecide(body, env = process.env, opts = {}) {
  const t0 = performance.now();
  try {
    const { engine } = getEngine(env, opts);
    const q = body && typeof body.q === 'string' ? body.q : '';
    return await engine.decide(q);
  } catch (e) {
    console.error('[decide] motor hatası:', e);
    return {
      clip_id: FALLBACK_ID, confidence: 0, reason: `sunucu hatası: ${String(e.message).slice(0, 80)}`,
      fallback: true, layer: 'fallback', latency_ms: Math.round(performance.now() - t0),
      tokens_in: 0, tokens_out: 0, cost_usd: 0,
    };
  }
}
