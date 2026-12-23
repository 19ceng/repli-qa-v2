import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRequest } from '../src/llm.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

test('katalogda ayrı bir wait_clip alanı var', () => {
  assert.equal(typeof catalog.wait_clip, 'object');
  assert.notEqual(catalog.wait_clip, null);
});

test('wait_clip: zorunlu alanlar, bekleme türü ve 10–60 sn aralık', () => {
  const w = catalog.wait_clip;
  assert.ok(w, 'catalog.wait_clip tanımlı olmalı');

  assert.match(w.clip_id, /^[A-Z][0-9]{2}$/);
  assert.equal(w.kind, 'bekleme');
  assert.match(w.video_id, /^[A-Za-z0-9_-]{11}$/);
  assert.equal(new URL(w.source_url).searchParams.get('v'), w.video_id, 'source_url orijinal videoyu göstermeli');
  assert.ok(Number.isInteger(w.start_s) && Number.isInteger(w.end_s));
  const dur = w.end_s - w.start_s;
  assert.ok(dur >= 10 && dur <= 60, `süre ${dur} sn`);
  for (const k of ['title', 'source_title', 'channel']) {
    assert.equal(typeof w[k], 'string', k);
    assert.ok(w[k].trim().length > 0, `${k} boş`);
  }
  assert.ok(Array.isArray(w.tags), 'tags dizi olmalı');
});

test('wait_clip, clips içinde yer almaz ve clips içinde bekleme türü yoktur', () => {
  const w = catalog.wait_clip;
  assert.ok(w, 'catalog.wait_clip tanımlı olmalı');

  const ids = catalog.clips.map((c) => c.clip_id);

  assert.ok(!ids.includes(w.clip_id), `${w.clip_id} clips içinde olmamalı`);
  assert.equal(catalog.clips.filter((c) => c.kind === 'bekleme').length, 0);
});

test('LLM isteği bekleme klibini sunmaz: enum tam olarak clips kimlikleridir', () => {
  const w = catalog.wait_clip;
  assert.ok(w, 'catalog.wait_clip tanımlı olmalı');

  const req = buildRequest('Prize çatal sokarsam ne olur?', catalog, 'm');
  const enumIds = req.response_format.json_schema.schema.properties.clip_id.enum;

  assert.ok(!enumIds.includes(w.clip_id), 'enum bekleme klibini içermemeli');
  assert.deepEqual(enumIds, catalog.clips.map((c) => c.clip_id));
});
