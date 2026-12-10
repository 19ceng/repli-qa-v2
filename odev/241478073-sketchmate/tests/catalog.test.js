// Ödev 9 · TDD: damıtılmış katalog sözleşmesi (önce kırmızı yazıldı)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const path = new URL('../catalog.json', import.meta.url);

test('catalog.json klasör kökünde ve en az 20 klip + 1 fallback klibi içerir', () => {
  assert.ok(existsSync(path), 'catalog.json bulunamadı');
  const c = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(c.clips.length >= 20);
  assert.equal(c.fallback.clip_id, 'FALLBACK');
});

test('her klip (fallback dahil) zorunlu alanlara ve 10–60 sn aralığa sahiptir', () => {
  const c = JSON.parse(readFileSync(path, 'utf8'));
  for (const clip of [...c.clips, c.fallback]) {
    for (const key of ['clip_id', 'source_url', 'title', 'transcript']) assert.equal(typeof clip[key], 'string', `${clip.clip_id}.${key}`);
    assert.ok(Array.isArray(clip.tags), `${clip.clip_id}.tags`);
    assert.ok(Number.isInteger(clip.start_s) && Number.isInteger(clip.end_s), `${clip.clip_id} start_s/end_s`);
    const len = clip.end_s - clip.start_s;
    assert.ok(len >= 10 && len <= 60, `${clip.clip_id}: ${len} sn`);
    assert.ok(clip.end_s <= clip.sure, `${clip.clip_id}: aralık videonun dışında`);
    assert.ok(clip.source_url.startsWith(`https://www.youtube.com/watch?v=${clip.youtube_id}&t=${clip.start_s}s`), `${clip.clip_id}: source_url`);
  }
});

test('clip_id değerleri benzersizdir ve next_clip yalnızca katalogdaki bir klibe gider', () => {
  const c = JSON.parse(readFileSync(path, 'utf8'));
  const ids = c.clips.map(x => x.clip_id);
  assert.equal(new Set(ids).size, ids.length);
  for (const clip of c.clips) if (clip.next_clip) assert.ok(ids.includes(clip.next_clip), clip.clip_id);
});
