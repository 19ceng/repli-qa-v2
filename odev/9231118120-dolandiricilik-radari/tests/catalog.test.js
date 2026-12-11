import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const clips = catalog.clips;

test('catalog has at least 20 answer clips plus FALLBACK_01', () => {
  assert.ok(clips.find((c) => c.clip_id === 'FALLBACK_01'), 'FALLBACK_01 missing');
  assert.ok(clips.filter((c) => c.clip_id !== 'FALLBACK_01').length >= 20);
});

test('clip ids are unique and UPPER_SNAKE', () => {
  const ids = clips.map((c) => c.clip_id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Z0-9_]+$/);
});

test('every clip has the required fields and a 10-60 s range', () => {
  for (const c of clips) {
    for (const k of ['clip_id', 'source_url', 'start_s', 'end_s', 'title', 'transcript', 'tags']) {
      assert.ok(c[k] !== undefined && c[k] !== '', `${c.clip_id}: ${k} missing`);
    }
    const d = c.end_s - c.start_s;
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: duration ${d}s out of 10-60`);
    assert.ok(Array.isArray(c.tags) && c.tags.length >= 3, `${c.clip_id}: needs >= 3 tags`);
  }
});

test('every source_url is an original YouTube watch link', () => {
  for (const c of clips) {
    assert.match(c.source_url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/, c.clip_id);
  }
});
