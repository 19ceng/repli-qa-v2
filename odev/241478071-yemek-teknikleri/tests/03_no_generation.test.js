// TDD davranış 3 — ÜRETİM YASAĞI: oynatılan her şey catalog.json'daki bir kayıttır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineWith, fakeLlm, catalog, golden, AMBIGUOUS_Q } from './helpers.js';
import { ALLOWED_RESULT_KEYS } from '../src/engine.js';

function assertFromCatalog(r) {
  const rec = catalog.find((c) => c.clip_id === r.clip_id);
  assert.ok(rec, `clip_id katalogda yok: ${r.clip_id}`);
  assert.deepEqual(r.clip, rec, 'clip alanı katalog kaydının aynısı olmalı');
  for (const k of Object.keys(r)) assert.ok(ALLOWED_RESULT_KEYS.includes(k), `izinsiz alan: ${k}`);
}

test('golden setteki her soru için cevap katalog kaydıdır (LLM yok)', async () => {
  const eng = engineWith(null);
  for (const g of golden) assertFromCatalog(await eng.decide(g.question));
});

test('LLM ek metin/üretim alanları döndürse bile cevaba sızmaz', async () => {
  const llm = fakeLlm(() => ({
    clip_id: 'JULIENNE_HAVUC_01', confidence: 0.9, reason: 'ok',
    generated_text: 'Uzun bir tarif uydurdum...', video_url: 'https://evil.example/x.mp4', clip: { title: 'sahte' },
  }));
  const r = await engineWith(llm).decide(AMBIGUOUS_Q);
  assertFromCatalog(r);
  assert.equal(r.layer, 'llm');
  assert.ok(!('generated_text' in r) && !('video_url' in r));
});

test('reason alanı kısa kalır (cevap değil gerekçe)', async () => {
  const llm = fakeLlm(() => ({ clip_id: 'JULIENNE_HAVUC_01', confidence: 0.9, reason: 'x'.repeat(5000) }));
  const r = await engineWith(llm).decide(AMBIGUOUS_Q);
  assert.ok(r.reason.length <= 160);
});

test('fallback klibi de katalogdaki gerçek bir kayıttır', async () => {
  const r = await engineWith(null).decide('');
  assertFromCatalog(r);
  assert.equal(r.clip.is_fallback, true);
});
