import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, golden } from './helpers.js';
import { embedUrl, youtubeId } from '../src/embed.js';

test('katalog: >=20 klip + tam 1 fallback, id benzersiz', () => {
  assert.ok(catalog.filter((c) => !c.is_fallback).length >= 20);
  assert.equal(catalog.filter((c) => c.is_fallback).length, 1);
  assert.equal(new Set(catalog.map((c) => c.clip_id)).size, catalog.length);
});

test('katalog: zorunlu alanlar ve 10–60 sn aralık', () => {
  for (const c of catalog) {
    for (const k of ['clip_id', 'source_url', 'title', 'transcript']) assert.ok(c[k], `${c.clip_id}.${k}`);
    assert.ok(Array.isArray(c.tags) && c.tags.length > 0, `${c.clip_id}.tags`);
    const d = c.end_s - c.start_s;
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: süre ${d} sn, 10–60 olmalı`);
  }
});

test('embed URL start/end içerir ve kaynağın başından değil start_s ile başlar', () => {
  const url = embedUrl({ source_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', start_s: 754, end_s: 794 });
  assert.match(url, /^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?/);
  assert.match(url, /start=754/);
  assert.match(url, /end=794/);
});

test('youtu.be ve geçersiz/yer tutucu linkler', () => {
  assert.equal(youtubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(embedUrl({ source_url: 'https://www.youtube.com/watch?v=TODO_X', start_s: 0, end_s: 20 }), null);
});

test('golden set: şart edilen dağılım ve beklenen id katalogda var', () => {
  const ids = new Set(catalog.map((c) => c.clip_id));
  const n = (cat) => golden.filter((g) => g.category === cat).length;
  assert.ok(golden.length >= 25);
  assert.ok(n('normal') >= 12);
  assert.ok(n('borderline') >= 5);
  assert.ok(n('ood') + n('attack') >= 5);
  assert.ok(n('variant') >= 3);
  for (const g of golden) assert.ok(ids.has(g.expected_clip_id), `bilinmeyen beklenen id: ${g.expected_clip_id}`);
});
