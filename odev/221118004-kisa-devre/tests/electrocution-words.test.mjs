// "Elektriğe kapılmak" means being electrocuted, but only "çarp-" was known; a first-aid
// question went to the model and lost the safety clip (seen while evaluating, 2026-12-08).
// Phrasings differ from the golden question on purpose.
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

test('elektriğe kapılan birine yardım sorusu kuralla ilk yardım klibine gider', async () => {
  for (const q of ['Annem elektriğe kapıldı, ilk yardım nasıl yapılır?', 'Elektriğe kapılan birini nasıl kurtarırım?']) {
    const llm = replying('{"clip_id":"F01","reason":"x"}');
    const d = await route(q, catalog, { llm });
    assert.equal(d.clip_id, 'G01', q);
    assert.equal(d.layer, 'keyword', q);
    assert.equal(llm.calls, 0, q);
  }
});

test('elektriğe kapılan yakınına dokunmak uyarı akışına girer', async () => {
  const llm = replying('{"clip_id":"F01","reason":"x"}');
  const d = await route('Elektriğe kapılan arkadaşıma elimle dokunursam ne olur?', catalog, { llm });
  assert.equal(d.clip_id, 'U02');
  assert.equal(d.next_clip_id, 'G01');
  assert.equal(llm.calls, 0);
});

test('"kapılı" gibi benzer sözcükler güvenlik akışına girmez', async () => {
  const llm = replying('{"clip_id":"E07","reason":"x"}');
  const d = await route('Kapılı prize çocuğum dokunursa ilk ne olur?', catalog, { llm });
  assert.notEqual(d.clip_id, 'G01');
  assert.notEqual(d.clip_id, 'U02');
});
