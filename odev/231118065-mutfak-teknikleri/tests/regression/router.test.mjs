import assert from 'node:assert/strict';
import test from 'node:test';
import { createRouter } from '../../src/router.mjs';

test('kural eşleşmesi olmayan geçerli soru seçiciye iletilir', async () => {
  const query = 'Havuç uzun ve çok ince şeritler halinde nasıl hazırlanır?';
  const calls = [];
  const route = createRouter({
    catalog: [
      { clip_id: 'JULIENNE_HAVUC', title: 'Havucu jülyen doğrama', tags: ['jülyen', 'havuç'] },
      { clip_id: 'FALLBACK', title: 'Soruyu netleştir', tags: [] }
    ],
    choose: async (question) => {
      calls.push(question);
      return { clip_id: 'JULIENNE_HAVUC' };
    }
  });

  const decision = await route(query);

  assert.deepEqual(calls, [query]);
  assert.equal(decision.clip_id, 'JULIENNE_HAVUC');
});
