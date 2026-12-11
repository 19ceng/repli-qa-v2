import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const oku = (yol) => JSON.parse(readFileSync(new URL(yol, import.meta.url), 'utf8'));
const katalog = oku('../catalog.json');
const altin = oku('./golden_eval.json');

test('katalogda en az 20 klip ve yedek klip var, kimlikler tekil', () => {
  const ids = katalog.clips.map((k) => k.clip_id);
  assert.ok(ids.length >= 21);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(katalog.fallback_id));
});

test('her klip 10-60 saniye, kaynak linki ve altyazısı dolu', () => {
  for (const k of katalog.clips) {
    const sure = k.end_s - k.start_s;
    assert.ok(sure >= 10 && sure <= 60, `${k.clip_id}: ${sure} sn`);
    assert.ok(k.end_s <= k.video_s, k.clip_id);
    // Kendi ürettiğimiz klibin YouTube videosu yoktur, kaynağı bu PR'dır.
    assert.match(k.source_url, k.video_id ? /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/ : /^https:\/\/github\.com\/19ceng\/repli-qa-v2\/pull\/43$/);
    assert.ok(k.title && k.transcript && k.tags.length, k.clip_id);
  }
});

test('altın setteki her beklenen klip katalogda var', () => {
  const ids = new Set(katalog.clips.map((k) => k.clip_id));
  assert.ok(altin.length >= 25);
  for (const s of altin) assert.ok(ids.has(s.expected_clip), s.id);
});

test('kendi ürettiğimiz klip (Remotion): dosyası depoda, 10-60 saniye', () => {
  const bizim = katalog.clips.filter((k) => k.file);
  for (const id of ['STALL', 'IHA_PARCALARI']) assert.ok(bizim.some((k) => k.clip_id === id), id);
  for (const k of bizim) {
    assert.match(k.file, /^klipler\/[\w-]+\.mp4$/);
    assert.ok(existsSync(new URL(`../${k.file}`, import.meta.url)), k.file);
    assert.ok(k.file_s >= 10 && k.file_s <= 60, k.clip_id);
  }
});
