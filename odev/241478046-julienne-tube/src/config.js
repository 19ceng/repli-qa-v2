// Ortam değişkenlerinden seçici kurar. Anahtar yoksa null → router fallback'e düşer.
import { makeGeminiSelector } from './llm/gemini.js';
import { makeOpenRouterSelector } from './llm/openrouter.js';

export function selectorFromEnv(env = process.env, name = env.ROUTER || 'gemini') {
  if (name === 'gemini') return makeGeminiSelector({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || undefined });
  if (name === 'openrouter') return makeOpenRouterSelector({ apiKey: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL || undefined });
  return null; // 'keyword': yalnızca ön katman
}
export const timeoutFromEnv = (env = process.env) => Number(env.LLM_TIMEOUT_MS) || 2500;
