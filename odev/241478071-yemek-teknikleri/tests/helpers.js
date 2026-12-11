import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';

export const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
export const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));

/** Çağrı sayan sahte LLM */
export function fakeLlm(impl) {
  const llm = { calls: 0, async select(q, c) { llm.calls++; return impl(q, c); } };
  return llm;
}

export const engineWith = (llm = null, thresholds) => createEngine({ catalog, llm, thresholds });

// Keyword katmanının net karar VERMEYECEĞİ, LLM'e giden belirsiz soru
export const AMBIGUOUS_Q = 'soğan hakkında bilgi ver';
