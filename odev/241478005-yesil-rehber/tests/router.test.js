import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRouter } from '../src/router.js';

const clips = [
  { clip_id: 'fallback', title: 'Tekrar sor', tags: ['yardım'] },
  { clip_id: 'marul', title: 'Marul', tags: ['marul'] },
];

test('katalog dışı bir model kararı güvenli fallback döndürür', async () => {
  const route = createRouter(clips, async () => ({ clip_id: 'uydurma', confidence: 0.99 }));
  const decision = await route('Bu bitkinin bakımı için ne yapmalıyım?');
  assert.equal(decision?.clip_id, 'fallback');
  assert.equal(decision.reason, 'invalid_decision');
  assert.equal(decision.fallback, true);
});

test('boş giriş Gemini çağrısı olmadan fallback seçer', async () => {
  let calls = 0;
  const route = createRouter(clips, async () => {
    calls++;
    return { clip_id: 'marul', confidence: 1 };
  });
  const decision = await route(' \n\t ');
  assert.equal(calls, 0);
  assert.equal(decision.clip_id, 'fallback');
  assert.equal(decision.reason, 'invalid_input');
});
