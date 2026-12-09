// Karar motoru davranışları (TDD). Her davranış önce kırmızı test olarak commit'lendi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide } from '../src/engine.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const FALLBACK = catalog.fallback_clip_id;

// LLM yerine geçen casus: kaç kez ve hangi istekle çağrıldığını kaydeder.
function spyLlm(result) {
  const fn = async (request) => {
    fn.calls.push(request);
    return typeof result === 'function' ? result(request) : result;
  };
  fn.calls = [];
  return fn;
}

test('B1: boş girdi LLM\'e gitmeden yedek klibe düşer', async () => {
  for (const q of ['', '   ', '\n\t ', null, undefined, 'a']) {
    const llm = spyLlm({ clip_id: 'OFSAYT_NEDIR', confidence: 0.9, reason: 'x' });
    const r = await decide(q, { catalog, llm });
    assert.equal(r.clip_id, FALLBACK, `girdi: ${JSON.stringify(q)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
    assert.equal(llm.calls.length, 0, 'LLM çağrılmamalı');
  }
});

// Anahtar kelime içermeyen, LLM'e gitmesi gereken belirsiz bir soru.
const AMBIGUOUS = 'dün akşamki maçta hakemin verdiği kararı hiç anlamadım';

test('B2: LLM katalog dışı clip_id döndürürse yedek klip oynar', async () => {
  const bad = [
    { clip_id: 'HACK_01', confidence: 0.99, reason: 'uydurma id' },
    { clip_id: 'ofsayt_nedir', confidence: 0.9, reason: 'küçük harf' },
    { clip_id: '', confidence: 0.9, reason: 'boş' },
    { confidence: 0.9, reason: 'clip_id yok' },
    'OFSAYT_NEDIR dedim ama JSON değil',
    null,
  ];
  for (const out of bad) {
    const llm = spyLlm(out);
    const r = await decide(AMBIGUOUS, { catalog, llm });
    assert.equal(llm.calls.length, 1, 'belirsiz soru LLM\'e gitmeli');
    assert.equal(r.clip_id, FALLBACK, `LLM çıktısı: ${JSON.stringify(out)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
  }
  // Kontrol: geçerli id kabul edilir.
  const ok = await decide(AMBIGUOUS, { catalog, llm: spyLlm({ clip_id: 'VAR_ACIK_NET_HATA', confidence: 0.7, reason: 'VAR' }) });
  assert.equal(ok.clip_id, 'VAR_ACIK_NET_HATA');
  assert.equal(ok.layer, 'llm');
  assert.equal(ok.fallback, false);
});

// SPEC.md §5: cevap nesnesinde bulunabilecek alanların tamamı.
const ALLOWED_KEYS = ['clip', 'clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason', 'usage'];
const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));

function assertOnlyCatalogContent(r, label) {
  assert.deepEqual(Object.keys(r).sort(), ALLOWED_KEYS, `${label}: izinsiz alan`);
  const record = catalog.clips.find((c) => c.clip_id === r.clip_id);
  assert.ok(record, `${label}: clip_id katalogda yok`);
  assert.deepEqual(r.clip, record, `${label}: oynatılan klip katalog kaydıyla birebir aynı olmalı`);
  assert.equal(typeof r.reason, 'string');
  assert.ok(r.reason.length <= 160, `${label}: reason 160 karakteri aşıyor`);
}

test('B3: üretim yasağı: cevapta katalog dışı içerik alanı yok, oynatılan her şey catalog.json kaydı', { todo: 'RED: LLM ek alanları ve uzun metin süzülmüyor' }, async () => {
  // LLM seçim dışında "cevap" üretmeye kalkışırsa bile bunlar kullanıcıya ulaşmamalı.
  const generated = 'VAR şöyle çalışır: önce hakem sahada karar verir, sonra... '.repeat(10);
  const llm = spyLlm({
    clip_id: 'VAR_ACIK_NET_HATA',
    confidence: 0.8,
    reason: generated,
    answer: generated,
    generated_text: generated,
    video_url: 'https://example.com/uretilmis.mp4',
    clip: { title: 'uydurma başlık', start_s: 0, end_s: 999 },
  });
  const r = await decide(AMBIGUOUS, { catalog, llm });
  assertOnlyCatalogContent(r, 'LLM ek alanlar');
  assert.ok(!('answer' in r) && !('generated_text' in r) && !('video_url' in r));
  assert.notEqual(r.clip.title, 'uydurma başlık');

  // Altın setteki her soru için de aynı garanti (LLM rastgele katalog id'leri seçse bile).
  const ids = catalog.clips.map((c) => c.clip_id);
  let i = 0;
  for (const c of golden.cases) {
    const pickAny = spyLlm(() => ({ clip_id: ids[i++ % ids.length], confidence: 0.5, reason: 'test', extra: 'x' }));
    assertOnlyCatalogContent(await decide(c.query, { catalog, llm: pickAny }), c.id);
  }
});
