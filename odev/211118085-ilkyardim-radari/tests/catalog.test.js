// Katalog sözleşmesi: 20+ klip + 1 fallback, her klip 10–60 sn, orijinal kaynak linki, transkript, etiket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const seed = JSON.parse(readFileSync(new URL('tools/catalog_seed.json', root))).clips;
const catPath = new URL('catalog.json', root);

test('tohum: 20+ klip, 1 fallback, benzersiz id, her klipte etiket', () => {
  const ids = seed.map((c) => c.clip_id);
  assert.equal(new Set(ids).size, ids.length, 'tekrarlanan clip_id');
  assert.equal(seed.filter((c) => c.fallback).length, 1);
  assert.ok(ids.includes('FALLBACK_112'));
  const normal = seed.filter((c) => !c.fallback);
  assert.ok(normal.length >= 20, `yalnızca ${normal.length} klip`);
  for (const c of normal) assert.ok(c.tags.length >= 3, `${c.clip_id} etiketi az`);
});

test('catalog.json (damıtılmış) sözleşmesi', { skip: !existsSync(catPath) && 'catalog.json henüz yok — python tools/distill.py' }, () => {
  const cat = JSON.parse(readFileSync(catPath));
  const ids = new Set(cat.map((c) => c.clip_id));
  assert.equal(ids.size, cat.length, 'tekrarlanan clip_id');
  for (const s of seed) assert.ok(ids.has(s.clip_id), `catalog.json'da eksik: ${s.clip_id}`);
  assert.ok(cat.filter((c) => !c.fallback).length >= 20);
  for (const c of cat) {
    const d = c.end_s - c.start_s;
    assert.ok(Number.isInteger(c.start_s) && c.start_s >= 0, `${c.clip_id} start_s`);
    assert.ok(d >= 10 && d <= 60, `${c.clip_id} süresi ${d} sn (10–60 olmalı)`);
    assert.match(c.video_id, /^[A-Za-z0-9_-]{11}$/, `${c.clip_id} video_id`);
    assert.equal(c.source_url, `https://www.youtube.com/watch?v=${c.video_id}`);
    assert.ok(typeof c.title === 'string' && c.title.length > 3);
    assert.ok(typeof c.transcript === 'string', `${c.clip_id} transcript alanı`);
    assert.ok(Array.isArray(c.tags));
  }
});
