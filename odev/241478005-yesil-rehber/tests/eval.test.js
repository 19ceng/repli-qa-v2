import assert from 'node:assert/strict';
import { test } from 'node:test';
import questions from './golden_eval.json' with { type: 'json' };
import catalog from '../src/catalog.js';
import { createRouter } from '../src/router.js';

test('altın set grup kotalarını, benzersiz kimlikleri ve katalog beklentilerini korur', () => {
  const ids = new Set(catalog.map((clip) => clip.clip_id));
  assert.equal(new Set(questions.map((item) => item.id)).size, questions.length);
  for (const [type, minimum] of Object.entries({ normal: 12, boundary: 5, adversarial: 5, repeat: 3 })) {
    assert.ok(questions.filter((item) => item.type === type).length >= minimum, type);
  }
  assert.ok(questions.every((item) => ids.has(item.expected_clip_id)));
  assert.ok(questions.some((item) => item.attack === true));
});

test('bonus temel çizgisi model çağırmaz; ürün ön katmanıyla aynı seçimleri korur', async () => {
  let calls = 0;
  const route = createRouter(catalog, async () => { calls++; }, { useProvider: false });
  assert.equal((await route(questions[0].question)).clip_id, questions[0].expected_clip_id);
  assert.equal((await route('Bu bitkide hangi değişikliği görmeliyim?')).clip_id, 'fallback');
  assert.equal(calls, 0);
});
