import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRouter } from '../src/router.js';
import { selectClip } from '../public/catalog-selection.js';

const clips = [
  { clip_id: 'fallback', title: 'Tekrar sor', tags: ['yardım'] },
  { clip_id: 'marul_fidesi_cimlenme', title: 'Marul', tags: ['marul'] },
  { clip_id: 'frenk_sogani_fidesi_dikimi', title: 'Frenk soğanı', tags: ['frenk soğanı'] },
];

test('katalog dışı bir model kararı güvenli fallback döndürür', async () => {
  for (const clip_id of ['uydurma', 'frenk_sogani_fidesi_dikimi']) {
    const route = createRouter(clips, async () => ({ clip_id, confidence: 0.99 }));
    const decision = await route('Marulun videosu var mı?');
    assert.equal(decision.clip_id, 'fallback');
    assert.equal(decision.reason, 'invalid_decision');
    assert.equal(decision.fallback, true);
  }
});

test('boş giriş Gemini çağrısı olmadan fallback seçer', async () => {
  let calls = 0;
  const route = createRouter(clips, async () => {
    calls++;
    return { clip_id: 'marul_fidesi_cimlenme', confidence: 1 };
  });
  const decision = await route(' \n\t ');
  assert.equal(calls, 0);
  assert.equal(decision.clip_id, 'fallback');
  assert.equal(decision.reason, 'invalid_input');
});

test('çıktı yalnızca SPEC alanlarını içerir ve oynatıcı medyayı katalogdan alır', async () => {
  const route = createRouter(clips, async () => ({
    clip_id: 'marul_fidesi_cimlenme', confidence: 1,
  }));
  const result = await route('Marulun videosu var mı?');
  assert.equal(result.layer, 'llm');
  assert.deepEqual(Object.keys(result).sort(), [
    'clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason',
  ]);
  const ready = { ...clips[1], source_url: 'https://example.com/catalog.webm', start_s: 10, end_s: 30 };
  const catalog = [clips[0], ready];
  const forged = { clip_id: ready.clip_id, clip: { source_url: 'https://example.com/forged.webm' } };
  assert.strictEqual(selectClip(forged, catalog), ready);
  assert.strictEqual(selectClip({ clip_id: 'uydurma', clip: forged.clip }, catalog), clips[0]);
});
