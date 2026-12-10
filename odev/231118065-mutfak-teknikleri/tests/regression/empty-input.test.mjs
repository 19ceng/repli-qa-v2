import assert from 'node:assert/strict';
import test from 'node:test';
import { createRouter } from '../../src/router.mjs';

test('boş girdi seçiciyi çağırmadan yedek klibe düşer', async () => {
  let modelCalls = 0;
  const route = createRouter({
    catalog: [
      { clip_id: 'JULIENNE_HAVUC', title: 'Havucu jülyen doğrama', tags: ['jülyen', 'havuç'] },
      { clip_id: 'FALLBACK', title: 'Soruyu netleştir', tags: [] }
    ],
    choose: async () => {
      modelCalls++;
      return { clip_id: 'JULIENNE_HAVUC' };
    }
  });

  const decision = await route(' \t\n ');

  assert.equal(modelCalls, 0, 'Boş girdi için model çağrısı yapılmamalı');
  assert.equal(decision.clip_id, 'FALLBACK');
  assert.equal(decision.layer, 'fallback');
  assert.equal(decision.fallback, true);
});
