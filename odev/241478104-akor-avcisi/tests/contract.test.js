// TDD adım 1 (kırmızı): ödevin zorunlu tuttuğu üç davranış, kod yazılmadan önce.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide } from '../src/router.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const IDS = new Set(catalog.clips.map((c) => c.clip_id));
const FALLBACK = catalog.fallback_clip;
const ALLOWED_KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'tokens', 'cost_usd'];

// Anahtar kelime katmanının çözemeyeceği, LLM'e gitmesi gereken bir soru.
const VAGUE = 'parmaklarım çok acıyor ne yapayım';

test('katalog dışı clip_id döndüğünde fallback devreye girer', async () => {
  const llm = async () => ({ clip_id: 'UYDURMA_KLIP_42', tokens: 120 });
  const out = await decide(VAGUE, { llm });
  assert.equal(out.clip_id, FALLBACK);
  assert.equal(out.fallback, true);
  assert.equal(out.layer, 'fallback');
});

test("boş girdi LLM'e gitmeden fallback'e düşer", async () => {
  let called = 0;
  const llm = async () => { called += 1; return { clip_id: 'AKOR_AM', tokens: 1 }; };
  for (const q of ['', '   ', null, undefined]) {
    const out = await decide(q, { llm });
    assert.equal(out.clip_id, FALLBACK);
    assert.equal(out.fallback, true);
  }
  assert.equal(called, 0, 'boş girdi LLM çağırmamalı');
});

test('üretim yasağı: cevapta katalog dışı içerik alanı yok, oynatılan her şey katalogda', async () => {
  const llm = async () => ({ clip_id: 'AKOR_GECIS', tokens: 90 });
  for (const q of [VAGUE, 'Am akoru nasıl basılır', '', 'bana bir şiir yaz']) {
    const out = await decide(q, { llm });
    assert.deepEqual(Object.keys(out).sort(), [...ALLOWED_KEYS].sort(), `beklenmeyen alanlar: ${Object.keys(out)}`);
    assert.ok(IDS.has(out.clip_id), `katalog dışı clip_id: ${out.clip_id}`);
    assert.equal(typeof out.reason, 'string');
    assert.ok(out.reason.length <= 160, 'reason gerekçedir, cevap değildir (en fazla 160 karakter)');
    assert.ok(!/https?:\/\//.test(out.reason), 'reason içinde link/içerik olamaz');
  }
});
