// API ile yerel dev sunucusunun ortak girişi.
import { readFileSync } from 'node:fs';
import { createEngine } from './engine.js';
import { createGeminiSelector } from './llm_gemini.js';
import { embedUrl } from './embed.js';

export function loadCatalog() {
  return JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
}

let engine;
function getEngine() {
  // API anahtarı yalnızca sunucu ortam değişkeninden okunur; istemciye asla gitmez.
  if (!engine) engine = createEngine({ catalog: loadCatalog(), llm: createGeminiSelector() });
  return engine;
}

export async function answer(question) {
  const result = await getEngine().decide(question);
  return { ...result, embed_url: embedUrl(result.clip) };
}
