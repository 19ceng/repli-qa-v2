import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choose } from '../src/jev.mjs';

test('Jev isteği katalog seçeneklerini kısıtlar ve ölçülen token kullanımını iletir', async () => {
  const clips = [{ clip_id: 'S001', title: 'Gebelik öncesi görüşme', tags: ['gebelik'] }];
  const usage = { input_tokens: 40, output_tokens: 6 };
  let recorded;
  const result = await choose('Gebelik öncesi randevu', clips, 'test-key', async (url, options) => {
    assert.equal(url, 'https://api.typesafe.ai/v1/systemone');
    const body = JSON.parse(options.body);
    assert.deepEqual(Object.keys(body.questions.answer.criteria), ['S001', 'FALLBACK']);
    assert.equal(body.questions.answer.type, 'choice');
    return new Response(JSON.stringify({ usage, answers: { answer: { choice: 'S001', confidence: 0.92 } } }));
  }, value => { recorded = value; });
  assert.equal(result.choice, 'S001');
  assert.deepEqual(recorded, usage);
});
