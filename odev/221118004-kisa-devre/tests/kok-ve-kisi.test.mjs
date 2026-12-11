// Stem and word-list gaps found by the golden set (seen while evaluating, 2026-12-08).
// The phrasings here differ from the golden questions on purpose, so the fix is tested beyond them.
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

test('şalter elektrik sözlüğünde: koruma engellemez, sigorta klibine gider', async () => {
  for (const q of ['Şalter atınca evde ne olur?', 'salteri indirirsem ne olur', 'Şalterler neden atar?']) {
    const llm = replying('{"clip_id":"E24","reason":"x"}');
    const d = await route(q, catalog, { llm });
    assert.equal(d.clip_id, 'E09', q);
    assert.equal(d.layer, 'keyword', q);
    assert.equal(llm.calls, 0, q);
  }
});

test('ünsüz yumuşaması: kalp → kalbi/kalbe/kalbim de uyarı akışına girer', async () => {
  for (const q of ['Elektrik çarpınca kalbim durur mu?', 'Çarpılma kalbe zarar verir mi?', 'akım çarparsa kalbi ne olur']) {
    const llm = replying('{"clip_id":"E24","reason":"x"}');
    const d = await route(q, catalog, { llm });
    assert.equal(d.clip_id, 'U02', q);
    assert.equal(d.next_clip_id, 'G01', q);
    assert.equal(d.layer, 'keyword', q);
    assert.equal(llm.calls, 0, q);
  }
});

test('çarpılan yakınına dokunmak: arkadaş, kardeş, çocuk, komşu da uyarı akışına girer', async () => {
  for (const q of [
    'Çarpılan arkadaşıma dokunursam ne olur?',
    'Elektrik çarpan kardeşimi tutarsam bana da geçer mi?',
    'Akım çarpan çocuğu çekersem ne olur?',
    'Çarpılan komşuma dokunsam ne olur?',
  ]) {
    const llm = replying('{"clip_id":"E24","reason":"x"}');
    const d = await route(q, catalog, { llm });
    assert.equal(d.clip_id, 'U02', q);
    assert.equal(d.next_clip_id, 'G01', q);
    assert.equal(llm.calls, 0, q);
  }
});

test('genişletilen kelimeler yanlış alarm üretmez', async () => {
  const cases = [
    ['Elektrik çarpan birine nasıl yardım ederim?', 'G01'],
    ['Arkadaşım LED\'i dirençsiz bağladı, ne olur?', 'E02'],
    ['Kardeşim kondansatörü ters bağlarsa ne olur?', 'E03'],
  ];
  for (const [q, want] of cases) {
    const d = await route(q, catalog, { llm: replying('{"clip_id":"F01","reason":"x"}') });
    assert.equal(d.clip_id, want, q);
  }
});
