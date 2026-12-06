// TDD adım 5 (kırmızı): altın setteki B04 ("F") guard tarafından "boş girdi" sayılıyordu.
// Tek harflik akor adı boş girdi değildir; ama gerçekten anlamsız tek karakterler reddedilmeli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockReason } from '../src/guards.js';
import { decide } from '../src/router.js';

test('tek harflik akor adı (A–G) guard\'dan geçer ve kendi klibine gider', async () => {
  for (const [q, id] of [['F', 'AKOR_F'], ['a', 'AKOR_A'], ['G', 'AKOR_G']]) {
    const out = await decide(q, { llm: async () => ({ clip_id: 'AKOR_NEDIR' }) });
    assert.equal(out.clip_id, id, `"${q}" → ${out.clip_id} (${out.reason})`);
  }
});

test('anlamsız tek karakter ve noktalama hâlâ reddedilir', () => {
  for (const q of ['x', '?', '1', '.']) assert.ok(blockReason(q), `"${q}" reddedilmeliydi`);
});
