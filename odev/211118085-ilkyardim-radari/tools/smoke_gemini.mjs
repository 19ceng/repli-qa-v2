// Tek bir Gemini çağrısıyla anahtar + model + şema çalışıyor mu? node tools/smoke_gemini.mjs
import { readFileSync, existsSync } from 'node:fs';
import { createGeminiSelector, DEFAULT_CHAIN } from '../src/llm_gemini.js';
import { loadCatalog } from '../src/load_catalog.js';

if (existsSync('.env')) for (const l of readFileSync('.env', 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }
const model = process.env.GEMINI_MODEL || DEFAULT_CHAIN;
const sel = createGeminiSelector({ apiKey: process.env.GEMINI_API_KEY, model });
const t0 = performance.now();
try {
  const out = await sel('annem fırın tepsisine elini değdirdi eli kıpkırmızı', loadCatalog().catalog);
  console.log(`✔ ${model} ${Math.round(performance.now() - t0)} ms →`, out);
} catch (e) {
  console.error(`✘ ${model}: ${e.message}. Model adı geçersizse .env içinde GEMINI_MODEL=gemini-2.5-flash-lite deneyin.`);
  process.exit(1);
}
