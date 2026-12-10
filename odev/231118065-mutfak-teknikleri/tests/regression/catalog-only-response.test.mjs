import assert from 'node:assert/strict';
import test from 'node:test';
import { createRouter } from '../../src/router.mjs';

const catalog = [
  { clip_id: 'JULIENNE_HAVUC', title: 'Havucu jülyen doğrama', tags: ['jülyen', 'havuç'] },
  { clip_id: 'FALLBACK', title: 'Soruyu netleştir', tags: [] }
];
const query = 'Havuç uzun ve çok ince şeritler halinde nasıl hazırlanır?';
const decisionFields = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason'];

test('çağrının yanıtında yalnızca katalog kimliği ve karar alanları bulunur', async () => {
  const route = createRouter({
    catalog,
    choose: async () => ({ clip_id: 'JULIENNE_HAVUC' })
  });

  const decision = await route(query);

  assert.equal(decision.clip_id, 'JULIENNE_HAVUC');
  assert.deepEqual(Object.keys(decision).sort(), decisionFields);
  assert.equal(decision.layer, 'llm');
  assert.equal(decision.fallback, false);
});

test('modelin eklediği içerik kullanıcıya ulaşmaz', async () => {
  const route = createRouter({
    catalog,
    choose: async () => ({
      clip_id: 'JULIENNE_HAVUC',
      generated_text: 'Modelin serbest metni',
      source_url: 'https://example.com/katalog-disi'
    })
  });

  const decision = await route(query);

  assert.equal(decision.clip_id, 'FALLBACK');
  assert.deepEqual(Object.keys(decision).sort(), decisionFields);
  assert.ok(catalog.some(({ clip_id }) => clip_id === decision.clip_id));
});
