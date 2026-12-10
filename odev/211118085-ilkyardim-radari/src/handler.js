// Ortak HTTP mantığı: Vercel fonksiyonu (api/decide.js) ve yerel dev sunucusu bunu kullanır.
import { createEngine } from './engine.js';
import { createGeminiSelector, DEFAULT_MODEL } from './llm_gemini.js';
import { loadCatalog } from './load_catalog.js';

let cached = null;

export function getEngine(env = process.env, root = process.cwd()) {
  if (cached) return cached;
  const { catalog, source } = loadCatalog(root);
  let llm = null;
  if (env.GEMINI_API_KEY) {
    llm = createGeminiSelector({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || DEFAULT_MODEL });
  }
  cached = { engine: createEngine({ catalog, llm, timeoutMs: Number(env.LLM_TIMEOUT_MS || 4000) }), source, llm: !!llm };
  return cached;
}

export async function handleDecide(body, env = process.env) {
  const { engine } = getEngine(env);
  const q = body && typeof body.q === 'string' ? body.q : '';
  return engine.decide(q);
}
