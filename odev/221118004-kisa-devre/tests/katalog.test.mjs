import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const clips = catalog.clips;
const KINDS = new Set(['normal', 'uyari', 'guvenlik', 'fallback']);

test('katalogda en az 20 klip ve tam bir fallback klibi var', () => {
  assert.ok(clips.filter((c) => c.kind !== 'fallback').length >= 20);
  const fallbacks = clips.filter((c) => c.kind === 'fallback');
  assert.equal(fallbacks.length, 1);
  assert.equal(catalog.fallback_clip_id, fallbacks[0].clip_id);
});

test('clip_id değerleri benzersiz', () => {
  const ids = clips.map((c) => c.clip_id);
  assert.equal(new Set(ids).size, ids.length);
});

for (const c of clips) {
  test(`${c.clip_id}: zorunlu alanlar ve 10–60 sn aralık`, () => {
    assert.match(c.clip_id, /^[A-Z][0-9]{2}$/);
    assert.ok(KINDS.has(c.kind), `bilinmeyen tür: ${c.kind}`);
    assert.match(c.video_id, /^[A-Za-z0-9_-]{11}$/);
    assert.equal(new URL(c.source_url).searchParams.get('v'), c.video_id, 'source_url orijinal videoyu göstermeli');
    assert.ok(Number.isInteger(c.start_s) && Number.isInteger(c.end_s));
    const dur = c.end_s - c.start_s;
    assert.ok(dur >= 10 && dur <= 60, `süre ${dur} sn`);
    for (const k of ['title', 'source_title', 'channel', 'question', 'transcript']) {
      assert.equal(typeof c[k], 'string', k);
      assert.ok(c[k].trim().length > 0, `${k} boş`);
    }
    assert.ok(Array.isArray(c.tags) && c.tags.length >= 2, 'en az iki etiket');
  });
}

test('tehlike akışı: her uyarı klibinin ardından katalogdaki bir güvenlik klibi gelir', () => {
  const byId = new Map(clips.map((c) => [c.clip_id, c]));
  const warnings = clips.filter((c) => c.kind === 'uyari');
  assert.ok(warnings.length >= 1);
  for (const w of warnings) {
    assert.equal(byId.get(w.then_clip_id)?.kind, 'guvenlik', `${w.clip_id} → ${w.then_clip_id}`);
  }
});
