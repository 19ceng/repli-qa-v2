import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { kararVer } from '../src/karar.mjs';
export const katalog = JSON.parse(await readFile(new URL('../catalog.json', import.meta.url))).clips;
const llm = (cevap) => { const f = async () => { f.cagri++; if (cevap instanceof Error) throw cevap; return cevap; }; f.cagri = 0; return f; };

test('davranış 1: LLM katalog dışı clip_id döndürürse yedek oynar', async () => {
  const r = await kararVer('ne yapsam bilemedim mutfakta', { katalog, llm: llm({ clip_id: 'UYDURMA_99', confidence: 0.99, reason: 'x' }) });
  assert.equal(r.clip_id, 'YEDEK'); assert.equal(r.fallback, true); assert.equal(r.layer, 'fallback');
});
