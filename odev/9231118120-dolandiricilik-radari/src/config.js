// Builds the engine from environment variables (Vercel env or local .env).
import { readFileSync, existsSync } from 'node:fs';
import { createEngine } from './engine.js';
import { geminiSelector, GEMINI_DEFAULT_MODEL } from './selectors/gemini.js';
import { openrouterSelector, OPENROUTER_DEFAULT_MODEL } from './selectors/openrouter.js';

export function loadCatalog() {
  return JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
}

/** Minimal .env reader (no dependency). Real env vars win. */
export function loadDotEnv(path = new URL('../.env', import.meta.url)) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

/** provider: 'gemini' | 'openrouter' | 'auto'. Returns { selector, label } (selector may be null). */
export function selectorFromEnv(env = process.env, provider = env.LLM_PROVIDER || 'auto', model = null) {
  const wantGemini = provider === 'gemini' || (provider === 'auto' && env.GEMINI_API_KEY);
  if (wantGemini && env.GEMINI_API_KEY) {
    const m = model || env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
    return { selector: geminiSelector({ apiKey: env.GEMINI_API_KEY, model: m }), label: `gemini:${m}` };
  }
  const wantOr = provider === 'openrouter' || provider === 'auto';
  if (wantOr && env.OPENROUTER_API_KEY) {
    const m = model || env.OPENROUTER_MODEL || OPENROUTER_DEFAULT_MODEL;
    return { selector: openrouterSelector({ apiKey: env.OPENROUTER_API_KEY, model: m }), label: `openrouter:${m}` };
  }
  return { selector: null, label: 'none (no API key: keyword + fallback only)' };
}

export function engineFromEnv(env = process.env) {
  const { selector, label } = selectorFromEnv(env);
  const timeoutMs = Number(env.ROUTER_TIMEOUT_MS) || 2000;
  return { engine: createEngine({ catalog: loadCatalog(), selector, timeoutMs }), label };
}
