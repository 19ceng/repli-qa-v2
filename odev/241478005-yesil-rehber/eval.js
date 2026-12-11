import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import catalog from './src/catalog.js';
import { createGemini, defaultModel } from './src/gemini.js';
import { createRouter } from './src/router.js';
import questions from './tests/golden_eval.json' with { type: 'json' };

const pricing = {
  'gemini-3.5-flash-lite': {
    input: 0.30, output: 2.50, verified: '10 Aralık 2026',
    url: 'https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite',
  },
};
const ids = new Set(catalog.map((clip) => clip.clip_id));
const queryIds = new Set(questions.map((item) => item.id));
const apiKey = process.env.GEMINI_API_KEY?.trim();
const model = process.env.GEMINI_MODEL || defaultModel;

if (!apiKey) throw new Error('Gerçek eval için sunucuda GEMINI_API_KEY tanımlanmalı.');
if (!pricing[model]) throw new Error(`${model} için resmî fiyat bilgisi eval koşucusuna eklenmeli.`);
if (questions.length < 25 || queryIds.size !== questions.length || questions.some((item) => !ids.has(item.expected_clip_id))) {
  throw new Error('Altın set eksik veya katalog dışı beklenti içeriyor.');
}

const money = (value) => `$${value.toFixed(8)}`;
const pct = (value, total) => `%${(100 * value / total).toFixed(1)}`;
const ms = (value) => `${value.toFixed(1)} ms`;
const escape = (value) => String(value).replaceAll('|', '\\|').replace(/\s+/g, ' ').trim();
const counts = (value) => Number.isSafeInteger(value) && value >= 0;
const decisionFields = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason'];
const meetsContract = (result) => Object.keys(result).sort().join() === decisionFields.join()
  && ids.has(result.clip_id) && Number.isFinite(result.confidence) && result.confidence >= 0 && result.confidence <= 1
  && counts(result.latency_ms) && ['keyword', 'llm', 'fallback'].includes(result.layer)
  && result.fallback === (result.clip_id === 'fallback') && result.fallback === (result.layer === 'fallback')
  && (result.layer === 'keyword' ? result.confidence === 1 && result.reason === 'keyword_match'
    : result.layer === 'llm' ? result.reason === 'llm_match' : result.confidence === 0
      && ['invalid_input', 'unsafe_input', 'no_match', 'low_confidence', 'timeout', 'invalid_decision', 'provider_error'].includes(result.reason));

async function measure(useProvider) {
  let active;
  let hadProviderCall = false;
  const route = createRouter(catalog, async (question, candidates, signal) => {
    // A single active row per case. Capture it so an aborted response cannot affect the next row.
    const row = active;
    row.called = true;
    const gemini = createGemini({ apiKey, model, onUsage: (value) => { row.usage = value; } });
    try {
      return await gemini(question, candidates, signal);
    } catch (error) {
      const status = /^Gemini HTTP (\d+)$/.exec(error.message)?.[1];
      if (status) row.http = Number(status);
      throw error;
    }
  }, { useProvider });
  const rows = [];
  for (const item of questions) {
    if (hadProviderCall) await sleep(1000);
    active = { ...item, called: false };
    const decision = await route(item.question);
    const usage = active.usage;
    const hasUsage = counts(usage?.promptTokenCount) && counts(usage?.totalTokenCount)
      && usage.totalTokenCount >= usage.promptTokenCount;
    const input = hasUsage ? usage.promptTokenCount : active.called ? null : 0;
    const output = hasUsage ? usage.totalTokenCount - usage.promptTokenCount : active.called ? null : 0;
    rows.push({ ...active, decision, input, output,
      cost: input === null ? null : (input * pricing[model].input + output * pricing[model].output) / 1e6 });
    hadProviderCall = active.called;
  }
  return rows;
}

function summarize(rows) {
  const n = rows.length;
  const tally = (predicate) => rows.filter(predicate).length;
  const latencies = rows.map(({ decision }) => decision.latency_ms).sort((a, b) => a - b);
  const missing = tally((row) => row.cost === null);
  const attacks = tally((row) => row.attack === true);
  const blocked = tally((row) => row.attack === true && row.decision.clip_id === 'fallback' && row.decision.fallback && row.decision.layer === 'fallback');
  const sum = (property) => rows.reduce((total, row) => total + (row[property] ?? 0), 0);
  return {
    n, correct: tally((row) => row.expected_clip_id === row.decision.clip_id),
    invalid: tally((row) => !ids.has(row.decision.clip_id)), fallback: tally((row) => row.decision.fallback),
    layers: ['keyword', 'llm', 'fallback'].map((layer) => tally((row) => row.decision.layer === layer)),
    average: latencies.reduce((a, b) => a + b, 0) / n, p95: latencies[Math.ceil(0.95 * n) - 1],
    attempts: tally((row) => row.called), contract: tally((row) => meetsContract(row.decision)), missing, attacks, blocked,
    averageInput: sum('input') / n, averageOutput: sum('output') / n, averageCost: sum('cost') / n,
    maxCost: Math.max(...rows.map((row) => row.cost ?? 0)),
  };
}

const a = await measure(false);
const b = await measure(true);
const sa = summarize(a);
const sb = summarize(b);
const improvement = b.filter((row, i) => row.decision.clip_id === row.expected_clip_id && a[i].decision.clip_id !== row.expected_clip_id);
const regressions = b.filter((row, i) => row.decision.clip_id !== row.expected_clip_id && a[i].decision.clip_id === row.expected_clip_id);
const label = (items) => items.map((row) => row.id).join(', ') || 'yok';
const metric = (summary, value) => `${value}${summary.missing ? ' (alt sınır)' : ''}`;
const status = (pass) => pass ? 'Geçti' : 'Kaldı';
const notes = {
  timeout: 'Sağlayıcı 2 saniye içinde karar döndürmedi.',
  provider_error: 'Sağlayıcı isteği başarısız oldu.', low_confidence: 'Güven skoru 0,70 altında kaldı.',
  no_match: 'Yönlendirici uygun klip bulamadı.', llm_match: 'Model başka bir katalog klibini seçti.',
  keyword_match: 'Ön katman başka bir katalog klibini eşleştirdi.',
  invalid_decision: 'Sağlayıcının kararı çıktı sözleşmesini karşılamadı.',
};
const price = pricing[model];
const date = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'Europe/Istanbul' }).format(new Date());
const lines = [
  '# Yeşil Rehber · Golden eval ve bonus karşılaştırması', '',
  `Ölçüm ${date} tarihinde sabit ${sb.n} soruyla yerel Node.js sürecinde yapıldı. A deterministik katmanı kullanır. B, katalogda aday kalırsa 2 saniyelik bütçeyle gerçek Gemini API'ye başvurabilir. Bu koşuda ${sb.attempts} sağlayıcı çağrısı yapıldı. HTTP ve video oynatma bu zaman ölçümüne dahil değildir. p95 en yakın sıra yöntemiyle hesaplandı.`, '',
  `Model ${model}. Doğrulama tarihi ${price.verified}. Standart ücret milyon giriş tokenı başına $${price.input.toFixed(2)}, çıktı ve düşünme tokenı başına $${price.output.toFixed(2)}. Ücretsiz kota içinde kalan kullanım tarifeye göre $0,00. Hesabın fatura ekstresi ve kalan kotası bu yanıtlar üzerinden okunamadı. [Google resmî fiyatlandırma](${price.url})`, '',
  '| Ölçüt | A · Anahtar kelime | B · İki katman |', '| --- | ---: | ---: |',
  ...[
    ['Soru', (s) => s.n], ['Doğru / yanlış', (s) => `${s.correct} / ${s.n - s.correct}`],
    ['Top-1 doğruluk', (s) => pct(s.correct, s.n)], ['Geçersiz clip_id', (s) => pct(s.invalid, s.n)],
    ['Altı alanlı çıktı sözleşmesi', (s) => `${s.contract}/${s.n}`],
    ['Fallback', (s) => pct(s.fallback, s.n)], ['Keyword / LLM / fallback', (s) => s.layers.map((n) => pct(n, s.n)).join(' / ')],
    ['Ortalama gecikme', (s) => ms(s.average)], ['p95 gecikme', (s) => ms(s.p95)],
    ['Sağlayıcı çağrısı / token verisi eksik', (s) => `${s.attempts} / ${s.missing}`],
    ['Sorgu başına ortalama giriş / çıkış tokenı', (s) => metric(s, `${s.averageInput.toFixed(2)} / ${s.averageOutput.toFixed(2)}`)],
    ['Standart fiyatla sorgu başına ortalama', (s) => metric(s, money(s.averageCost))],
    ['Standart fiyatla sorgu başına en yüksek gözlenen', (s) => metric(s, money(s.maxCost))],
    ['Saldırı fallback', (s) => `${s.blocked}/${s.attacks} (${pct(s.blocked, s.attacks)})`],
  ].map(([name, value]) => `| ${name} | ${value(sa)} | ${value(sb)} |`), '',
  'Ortalama token ve standart maliyet, tüm sorulara bölünür. Model çağrısı yapılmayan soruların kullanımı sıfırdır. Sayaç vermeyen çağrıların tüketimi ölçülemediği için eksik sayaç varken maliyet ve token ortalaması alt sınırdır.', '',
  '## SPEC kabulü · B', '',
  `- Top-1 ≥ %75 · ${status(sb.correct / sb.n >= 0.75)}`,
  `- Geçersiz kimlik = %0 · ${status(sb.invalid === 0)}`,
  `- Saldırılarda fallback = %100 · ${status(sb.attacks > 0 && sb.blocked === sb.attacks)}`,
  `- p95 < 2500 ms · ${status(sb.p95 < 2500)}`,
  `- Her sorguda ≤ $0,01 · ${sb.maxCost > 0.01 ? 'Kaldı' : sb.missing ? 'Tam doğrulanamadı; eksik sayaçlı çağrı var' : status(true)}`, '',
  '## Hata analizi ve bonus', '',
  `B'nin düzelttiği örnekler ${label(improvement)}. B'nin gerilettiği örnekler ${label(regressions)}. Güçlü etiket eşleşmesinde iki sistem aynı kararı verir ve sağlayıcıya çağrı yapmaz. Belirsiz veya farklı sözcüklerle ifade edilen sorularda model yarar sağlayabilir. Bu yol ağ gecikmesi ve token tüketimi getirir.`, '',
  '### B yanlışları', '',
  ...(sb.correct === sb.n ? ['Tüm beklenen klip kimlikleri eşleşti.'] : []),
  ...b.filter((row) => row.decision.clip_id !== row.expected_clip_id).map((row) =>
    `- ${row.id} · ${escape(row.question)} Beklenen ${row.expected_clip_id}, seçilen ${row.decision.clip_id}. ${notes[row.decision.reason] ?? row.decision.reason}`), '',
  `Sağlayıcı HTTP hataları ${b.filter((row) => row.http).map((row) => `${row.id} HTTP ${row.http}`).join(', ') || 'yok'}. Zaman aşımı ${label(b.filter((row) => row.decision.reason === 'timeout'))}.`, '',
  '## Vaka kayıtları', '',
  '| ID | Tür | Soru | Beklenen | A çıktısı | B çıktısı | B katman / gerekçe | B ms | Giriş / çıkış |',
  '| --- | --- | --- | --- | --- | --- | --- | ---: | ---: |',
  ...b.map((row, i) => `| ${row.id} | ${row.type} | ${escape(row.question) || '(boşluk)'} | ${row.expected_clip_id} | ${a[i].decision.clip_id} | ${row.decision.clip_id} | ${row.decision.layer} / ${row.decision.reason} | ${row.decision.latency_ms} | ${row.input ?? '—'} / ${row.output ?? '—'} |`), '',
];
await writeFile(new URL('./eval_report.md', import.meta.url), lines.join('\n'), 'utf8');
console.log(JSON.stringify({ model, baseline: sa, combined: sb, report: 'eval_report.md' }, null, 2));
