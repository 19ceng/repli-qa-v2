import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers.js';
import { RULES } from '../src/keyword.js';

test('katalog: en az 20 klip + 1 fallback, benzersiz clip_id', () => {
  const ids = catalog.clips.map((c) => c.clip_id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(catalog.fallback_clip_id));
  assert.ok(ids.length - 1 >= 20, `fallback hariç ${ids.length - 1} klip`);
});

test('katalog: her klip 10–60 sn, kaynak süresini aşmaz, orijinal YouTube linki ve gerekli alanlar var', () => {
  for (const c of catalog.clips) {
    for (const k of ['clip_id', 'source_url', 'start_s', 'end_s', 'title', 'transcript', 'tags']) assert.ok(k in c, `${c.clip_id}: ${k} eksik`);
    const d = c.end_s - c.start_s;
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: süre ${d}`);
    assert.ok(c.end_s <= c.source_length_s, `${c.clip_id}: aralık video süresini aşıyor`);
    assert.equal(c.source_url, `https://www.youtube.com/watch?v=${c.video_id}`);
    assert.match(c.video_id, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(Array.isArray(c.tags) && c.tags.length > 0);
    assert.ok(catalog.categories.includes(c.category), `${c.clip_id}: kategori`);
  }
});

test('her normal klibin anahtar kelime kuralı var; kural tablosunda katalog dışı id yok', () => {
  const ids = new Set(catalog.clips.map((c) => c.clip_id));
  for (const id of Object.keys(RULES)) assert.ok(ids.has(id), `kuraldaki ${id} katalogda yok`);
  for (const c of catalog.clips) if (c.clip_id !== catalog.fallback_clip_id) assert.ok(RULES[c.clip_id], `${c.clip_id} için kural yok`);
});
