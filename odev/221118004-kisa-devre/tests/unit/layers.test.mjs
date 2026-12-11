// Unit tests for the pure building blocks of each decision layer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, tokens, guard, MAX_QUERY } from '../../src/guard.mjs';
import { dangerPick, keywordPick, matchRules } from '../../src/rules.mjs';
import { buildRequest, catalogLines } from '../../src/llm.mjs';
import { llmFromEnv } from '../../src/main.mjs';
import { catalog } from '../helpers/http.mjs';

test('normalize: Türkçe büyük/küçük harf ve harf katlama', () => {
  assert.equal(normalize('ÇARPILIRSAM'), 'carpilirsam');
  assert.equal(normalize('İNCE TEL'), 'ince tel');
  assert.equal(normalize('Işık  Şalter\tÖğün Ü'), 'isik salter ogun u');
  assert.equal(normalize('  boşluk  '), 'bosluk');
});

test('tokens: noktalama ve rakamlar ayrılır, boş parça kalmaz', () => {
  assert.deepEqual(tokens(normalize('Pil,  (artı)-eksi? 9V!')), ['pil', 'arti', 'eksi', '9v']);
  assert.deepEqual(tokens('...'), []);
});

test('guard: uzunluk sınırı tam 300 karakterde', () => {
  const at = ('akım ').repeat(60).slice(0, MAX_QUERY - 1) + 'x'; // trim() bırakmasın diye boşlukla bitmez
  assert.equal(at.length, MAX_QUERY);
  assert.equal(guard(at).block, false);
  assert.equal(guard(at + 'x').block, true);
});

test('guard: konu dışı ama elektriğe benzeyen kelimeler engellenir', () => {
  for (const q of ['televizyonda ne var', 'pilav nasıl pişer', 'kısaca anlat bakalım']) {
    assert.equal(guard(q).block, true, q);
  }
});

test('keywordPick: eşit özgüllükte iki kural varsa karar vermez', () => {
  const toks = ['kondansator', 'ters', 'dokun'];
  assert.deepEqual(matchRules(toks).map((m) => m.id).sort(), ['E03', 'E22']);
  assert.equal(keywordPick(toks), null);
});

test('keywordPick: daha çok grubu eşleşen kural kazanır', () => {
  assert.equal(keywordPick(tokens(normalize('ince tel büyük akımla erir mi'))), 'E13');
});

test('dangerPick: tehlikeli eylem diğer kelimelerden önce gelir', () => {
  assert.equal(dangerPick(['priz', 'sokarsam', 'carpar', 'yardim']), 'U01');
  assert.equal(dangerPick(['kondansatore', 'dokunursam', 'carpar']), null);
});

test('catalogLines: yalnız kimlik, başlık ve etiket; yedek klip işaretli', () => {
  const lines = catalogLines(catalog).split('\n');
  assert.equal(lines.length, catalog.clips.length);
  for (const line of lines) assert.equal(line.split(' | ').length, 3, line);
  assert.ok(lines.some((l) => l.startsWith(`${catalog.fallback_clip_id} (yedek)`)));
});

test('buildRequest: max_tokens yalnız bir kimlik ve kısa gerekçeye yeter', () => {
  const req = buildRequest('soru', catalog, 'm');
  assert.ok(req.max_tokens <= 150);
  assert.equal(req.response_format.json_schema.strict, true);
});

test('llmFromEnv: anahtar yoksa veya yer tutucuysa model kapalı', () => {
  assert.equal(llmFromEnv({}), undefined);
  assert.equal(llmFromEnv({ OPENROUTER_API_KEY: 'your_openrouter_api_key_here' }), undefined);
  assert.equal(typeof llmFromEnv({ OPENROUTER_API_KEY: 'k' }), 'function');
  assert.equal(typeof llmFromEnv({ LLM_BASE_URL: 'http://localhost:11434/v1' }), 'function');
});
