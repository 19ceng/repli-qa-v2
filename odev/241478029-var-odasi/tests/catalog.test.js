// Katalog sözleşmesi (SPEC.md §3). Damıtılmış katalog bu testlerden geçmeden yayına çıkamaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RED = 'RED: catalog.json henüz yok';
const load = () => JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

test('katalogda en az 20 klip ve tanımlı bir fallback klibi var', { todo: RED }, () => {
  const cat = load();
  const ids = cat.clips.map((c) => c.clip_id);
  assert.ok(ids.includes(cat.fallback_clip_id), 'fallback_clip_id katalogda olmalı');
  assert.ok(ids.filter((id) => id !== cat.fallback_clip_id).length >= 20, 'en az 20 normal klip');
});

test('her klip zorunlu alanlara sahip ve clip_id benzersiz', { todo: RED }, () => {
  const cat = load();
  const seen = new Set();
  for (const c of cat.clips) {
    assert.match(c.clip_id, /^[A-Z0-9_]+$/, `geçersiz clip_id: ${c.clip_id}`);
    assert.ok(!seen.has(c.clip_id), `tekrar eden clip_id: ${c.clip_id}`);
    seen.add(c.clip_id);
    for (const f of ['title', 'source_url', 'video_id', 'source_title', 'channel', 'transcript', 'category']) {
      assert.equal(typeof c[f], 'string', `${c.clip_id}.${f} string olmalı`);
      assert.ok(c[f].trim().length > 0, `${c.clip_id}.${f} boş olamaz`);
    }
    assert.ok(Array.isArray(c.tags) && c.tags.length > 0, `${c.clip_id}.tags boş olamaz`);
    assert.ok(Array.isArray(c.keywords), `${c.clip_id}.keywords dizi olmalı`);
  }
});

test('her klip 10-60 saniye arasında (start_s-end_s aralığı)', { todo: RED }, () => {
  for (const c of load().clips) {
    assert.ok(Number.isInteger(c.start_s) && c.start_s >= 0, `${c.clip_id}.start_s`);
    assert.ok(Number.isInteger(c.end_s), `${c.clip_id}.end_s`);
    const d = c.end_s - c.start_s;
    assert.ok(d >= 10 && d <= 60, `${c.clip_id} süresi ${d} sn (10-60 olmalı)`);
  }
});

test('her klibin orijinal YouTube linki video_id ile tutarlı', { todo: RED }, () => {
  for (const c of load().clips) {
    assert.match(c.video_id, /^[A-Za-z0-9_-]{11}$/, `${c.clip_id}.video_id`);
    assert.equal(c.source_url, `https://www.youtube.com/watch?v=${c.video_id}`, `${c.clip_id}.source_url`);
  }
});
