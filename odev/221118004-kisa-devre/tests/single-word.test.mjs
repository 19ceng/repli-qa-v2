// A one-word question gives the model nothing to decide on; it picked an unrelated clip
// in the hybrid eval (seen while evaluating, 2026-12-08). Words differ from the golden question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route } from '../src/router.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

function replying(text) {
  const fn = async () => {
    fn.calls += 1;
    return text;
  };
  fn.calls = 0;
  return fn;
}

test('tek kelimelik belirsiz soru modele gitmez, yedek klip açılır', async () => {
  for (const q of ['akım', 'Voltaj?', '  gerilim  ']) {
    const llm = replying('{"clip_id":"E17","reason":"x"}');
    const d = await route(q, catalog, { llm });
    assert.equal(d.clip_id, catalog.fallback_clip_id, q);
    assert.equal(llm.calls, 0, q);
  }
});

test('tek kelime kuralla eşleşiyorsa klip yine açılır; iki kelimelik soru modele gider', async () => {
  const llm = replying('{"clip_id":"E24","reason":"x"}');
  assert.equal((await route('yıldırım', catalog, { llm })).clip_id, 'E27');
  assert.equal(llm.calls, 0);
  const d = await route('elektrik nedir', catalog, { llm });
  assert.equal(d.layer, 'llm');
  assert.equal(llm.calls, 1);
});
