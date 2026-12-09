// Katalog sözleşmesi (SPEC.md §5): damıtılmış kataloğun şekli ve sınırları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prefilter } from '../src/router.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url)));
const REQUIRED = ['clip_id', 'title', 'channel', 'source_url', 'video_id', 'start_s', 'end_s', 'transcript', 'tags', 'keywords'];

test('En az 20 normal klip + FALLBACK_01', () => {
  assert.ok(catalog.some((c) => c.clip_id === 'FALLBACK_01'));
  assert.ok(catalog.filter((c) => c.clip_id !== 'FALLBACK_01').length >= 20);
});

test('Her klip zorunlu alanlara sahip, id benzersiz ve BÜYÜK_HARF', () => {
  const seen = new Set();
  for (const c of catalog) {
    for (const k of REQUIRED) assert.ok(c[k] !== undefined && c[k] !== '', `${c.clip_id}: ${k} eksik`);
    assert.match(c.clip_id, /^[A-Z0-9_]+$/);
    assert.ok(!seen.has(c.clip_id), `tekrar eden id ${c.clip_id}`);
    seen.add(c.clip_id);
    assert.ok(c.transcript.length >= 40, `${c.clip_id}: transkript çok kısa`);
  }
});

test('Her aralık 10–60 sn ve kaynak linki aynı videoya işaret ediyor', () => {
  for (const c of catalog) {
    const d = c.end_s - c.start_s;
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: süre ${d} sn`);
    assert.match(c.video_id, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(c.source_url.startsWith(`https://www.youtube.com/watch?v=${c.video_id}`), c.clip_id);
  }
});

test('Her klip kendi başlığıyla ön katmanda çakışmasız bulunabilir ya da LLM\'e bırakılır', () => {
  for (const c of catalog.filter((x) => x.clip_id !== 'FALLBACK_01')) {
    const d = prefilter(c.title, catalog);
    if (d?.kind === 'keyword') assert.equal(d.clip_id, c.clip_id, `"${c.title}" başka klibe gitti: ${d.clip_id}`);
  }
});
