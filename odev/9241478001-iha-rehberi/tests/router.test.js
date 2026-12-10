import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { karar } from '../src/router.js';

const katalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ids = new Set(katalog.clips.map((k) => k.clip_id));

// Çağrılırsa testi düşüren sahte LLM: "LLM'e gidilmedi" iddiasını kanıtlar.
const yasakLLM = async () => assert.fail('LLM çağrılmamalıydı');
const sahteLLM = (cevap) => async () => cevap;

// 1. davranış: boş girdi LLM'e gitmeden yedeğe düşer
for (const bos of ['', '   ', '?!.', null, undefined]) {
  test(`boş girdi yedeğe düşer: ${JSON.stringify(bos)}`, { todo: true }, async () => {
    const c = await karar(bos, { katalog, secici: yasakLLM });
    assert.equal(c.clip_id, katalog.fallback_id);
    assert.equal(c.layer, 'fallback');
    assert.equal(c.fallback, true);
  });
}
