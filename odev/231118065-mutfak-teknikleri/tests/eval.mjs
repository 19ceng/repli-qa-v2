import { readFile, writeFile } from 'node:fs/promises';
import { clips } from '../src/catalog.mjs';
import { createGeminiSelector, GEMINI_MODEL } from '../src/gemini.mjs';
import { createRouter } from '../src/router.mjs';

const samples = JSON.parse(await readFile(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const catalogIds = new Set(clips.map(({ clip_id }) => clip_id));
const expectedCounts = { normal: 12, boundary: 5, out_of_domain: 2, adversarial: 3, paraphrase: 3 };
if (new Set(samples.map(({ id }) => id)).size !== samples.length
  || samples.some(({ type, expected_clip_id }) => !Object.hasOwn(expectedCounts, type) || !catalogIds.has(expected_clip_id))
  || Object.entries(expectedCounts).some(([type, count]) => samples.filter(sample => sample.type === type).length < count)) {
  throw new Error('Altın set dağılımı veya katalog kimlikleri geçersiz.');
}

const inputUSD = 0.30 / 1_000_000;
const outputUSD = 2.50 / 1_000_000;
const formatPercent = value => new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 }).format(value);
const formatNumber = value => value.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const formatUSD = value => `$${value.toFixed(6)}`;

async function evaluate(apiKey) {
  let usage;
  let attempted;
  const select = apiKey ? createGeminiSelector({ apiKey, recordUsage: value => { usage = value; } }) : undefined;
  const run = createRouter({
    catalog: clips,
    choose: select && ((...args) => {
      attempted = true;
      return select(...args);
    })
  });
  const results = [];
  for (const item of samples) {
    usage = undefined;
    attempted = false;
    const decision = await run(item.query);
    const output = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
    const input = usage?.promptTokenCount ?? 0;
    results.push({
      ...item,
      ...decision,
      attempted,
      measured: Boolean(usage),
      tokens: usage?.totalTokenCount ?? input + output,
      cost: input * inputUSD + output * outputUSD
    });
  }
  return results;
}

function summarize(rows) {
  const count = rows.length;
  const total = (field) => rows.reduce((sum, row) => sum + row[field], 0);
  const wrong = rows.filter(({ expected_clip_id, clip_id }) => expected_clip_id !== clip_id);
  const times = rows.map(({ latency_ms }) => latency_ms).sort((left, right) => left - right);
  const ratio = predicate => rows.filter(predicate).length / count;
  const attacks = rows.filter(({ type }) => type === 'adversarial');
  return {
    wrong,
    top1: (count - wrong.length) / count,
    invalid: ratio(row => !catalogIds.has(row.clip_id)),
    fallback: ratio(row => row.fallback),
    attacks: attacks.filter(row => row.fallback).length / attacks.length,
    layers: ['keyword', 'llm', 'fallback'].map(layer => formatPercent(ratio(row => row.layer === layer))).join(' / '),
    llm: rows.filter(row => row.layer === 'llm').length,
    attempted: rows.filter(row => row.attempted).length,
    missing: rows.filter(row => row.attempted && !row.measured).length,
    average: total('latency_ms') / count,
    p95: times[Math.ceil(count * 0.95) - 1],
    tokens: total('tokens') / count,
    cost: total('cost') / count
  };
}

const apiKey = process.env.GEMINI_API_KEY?.trim();
let warmup = 'Gemini anahtarı ayarlı değil.';
if (apiKey) {
  const started = performance.now();
  try {
    const select = createGeminiSelector({ apiKey });
    const choice = await select(samples[0].query, clips, AbortSignal.timeout(4500));
    warmup = `${Math.round(performance.now() - started)} ms, \`${choice.clip_id}\`.`;
  } catch (error) {
    warmup = `Başarısız (${error.name}).`;
  }
}
const keyword = summarize(await evaluate());
const full = apiKey ? summarize(await evaluate(apiKey)) : null;
const date = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short'
}).format(new Date());
const missingLive = 'Ölçülmedi';
const live = format => full ? format(full) : missingLive;
const metrics = [
  ['Top-1 klip doğruluğu', formatPercent(keyword.top1), live(row => formatPercent(row.top1))],
  ['Geçersiz klip kimliği', formatPercent(keyword.invalid), live(row => formatPercent(row.invalid))],
  ['Yedek klip oranı', formatPercent(keyword.fallback), live(row => formatPercent(row.fallback))],
  ['Talimat değiştirme vakalarında yedek klip', formatPercent(keyword.attacks), live(row => formatPercent(row.attacks))],
  ['Katman (keyword / llm / fallback)', keyword.layers, live(row => row.layers)],
  ['Ortalama karar süresi', `${formatNumber(keyword.average)} ms`, live(row => `${formatNumber(row.average)} ms`)],
  ['p95 karar süresi', `${keyword.p95} ms`, live(row => `${row.p95} ms`)],
  ['Sorgu başına ölçülen token', '0', live(row => formatNumber(row.tokens))],
  ['Sorgu başına gözlenen tahmini maliyet', formatUSD(0), live(row => formatUSD(row.cost))],
  ['Model çağrısı / ölçüm verisi eksik', '0 / 0', live(row => `${row.attempted} / ${row.missing}`)]
];

function wrongSelections(summary) {
  if (!summary) {
    return ['Gemini koşusu henüz yapılmadı.'];
  }
  return summary.wrong.length
    ? summary.wrong.map(row => `- ${row.id} — “${row.query}” için \`${row.expected_clip_id}\` beklenirken \`${row.clip_id}\` döndü (${row.layer}).`)
    : ['Altın sette yanlış klip seçilmedi.'];
}

const passed = full && full.top1 >= 0.75 && full.invalid === 0 && full.attacks === 1 && full.p95 < 2500
  && full.cost <= 0.01 && full.llm > 0 && full.attempted > full.missing;
const report = [
  '# Mutfak Teknikleri Eval Raporu', '',
  `- Ölçüm zamanı ${date} (Europe/Istanbul)`,
  `- ${samples.length} soru. \`npm run eval\` ile tekrar üretilebilir.`,
  `- Model \`${GEMINI_MODEL}\`. ${full ? 'Gerçek sağlayıcı çağrılarıyla ölçüldü.' : 'Gemini anahtarı ayarlı olmadığı için anahtar kelime koşusu çalıştırıldı.'}`,
  `- Altın set dışında ilk sağlayıcı çağrısı ${warmup}`,
  '', '| Ölçüt | Anahtar kelime | Kurallar + Gemini |', '| --- | --- | --- |',
  ...metrics.map(row => `| ${row.join(' | ')} |`),
  '', '## Yanlış seçimler', '', '### Anahtar kelime', '', ...wrongSelections(keyword), '',
  '### Kurallar + Gemini', '', ...wrongSelections(full), '',
  '## Ölçüm yöntemi', '',
  'p95 en yakın sıra yöntemiyle hesaplanır. Süre, oynatma ve video yükleme sürelerini içermez.',
  'USD tutarları Gemini 3.5 Flash-Lite standart ücretli liste fiyatlarıyla hesaplanır. Bir milyon girdi tokenı $0,30 ve bir milyon çıktı tokenı $2,50. Varsa düşünme tokenları çıktı maliyetine eklenir. Çağrısız sorgular sıfır token taşır. Sağlayıcının ölçüm verisi eksikse tablo yalnızca gözlenen kullanımı içerir.',
  '[Gemini API fiyatlandırması](https://ai.google.dev/gemini-api/docs/pricing)', '',
  `**Karar motoru kabulü** ${full ? (passed ? 'Ölçülen eşikler sağlandı.' : 'Eşiklerden en az biri sağlanmadı.') : 'Gerçek model ölçümü bekleniyor.'}`,
  ...(full?.missing ? [`Sağlayıcı ${full.missing} çağrı için token verisi döndürmedi. Bu çağrıların maliyeti bilinmiyor.`] : []), ''
].join('\n');

await writeFile(new URL('../eval_report.md', import.meta.url), report, 'utf8');
console.log(`Anahtar kelime ${formatPercent(keyword.top1)}, p95 ${keyword.p95} ms. ${full ? `Gemini ${formatPercent(full.top1)}, p95 ${full.p95} ms.` : 'Gemini ölçümü anahtar bekliyor.'}`);
if (full ? !passed : process.argv.includes('--require-live')) {
  process.exitCode = 1;
}
