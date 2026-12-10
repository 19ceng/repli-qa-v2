import assert from 'node:assert/strict';
import test from 'node:test';
import { createRouter } from '../../src/router.mjs';

test('katalog dışı model seçimi katalogdaki yedek klibe düşer', async () => {
  const catalog = [
    { clip_id: 'JULIENNE_HAVUC', title: 'Havucu jülyen doğrama', tags: ['jülyen', 'havuç'] },
    { clip_id: 'FALLBACK', title: 'Soruyu netleştir', tags: [] }
  ];
  let modelCalls = 0;
  const route = createRouter({
    catalog,
    choose: async () => {
      modelCalls++;
      return { clip_id: 'KATALOG_DISI' };
    }
  });

  const decision = await route('Havuç uzun ve çok ince şeritler halinde nasıl hazırlanır?');

  assert.equal(modelCalls, 1);
  assert.equal(decision.clip_id, 'FALLBACK');
  assert.equal(decision.fallback, true);
  assert.equal(decision.layer, 'fallback');
  assert.ok(catalog.some(({ clip_id }) => clip_id === decision.clip_id));
});
