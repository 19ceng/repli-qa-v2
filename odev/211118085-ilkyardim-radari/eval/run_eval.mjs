// Eval koşucusu (tek komut):  npm run eval            → tam sistem (keyword + Gemini + fallback)
//                             npm run eval:keyword    → yalnız deterministik katman
//                             npm run eval:bonus      → ikisini aynı altın sette kıyaslar (+10 bonus tablosu)
//                             node eval/run_eval.mjs --compare --remote https://<site>.vercel.app   → canlı API'yi ölçer
//                             node eval/run_eval.mjs --compare --replay eval/live_results.json      → kaydedilmiş canlı sonuçtan rapor
// Çıktı: eval_report.md (klasör kökü)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { createGeminiSelector, DEFAULT_MODEL, DEFAULT_CHAIN, PRICING } from '../src/llm_gemini.js';
import { loadCatalog } from '../src/load_catalog.js';

// .env (varsa) oku — anahtar repoya girmez
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const argv = process.argv.slice(2);
const args = new Set(argv);
const argVal = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const REMOTE = argVal('--remote');
const REPLAY = argVal('--replay');
const DELAY = Number(process.env.EVAL_DELAY_MS ?? 4500); // ücretsiz katman dakika limiti için LLM çağrıları arası bekleme
const golden = JSON.parse(readFileSync('tests/golden_eval.json', 'utf8'));
const { catalog, source } = loadCatalog();
const ids = new Set(catalog.map((c) => c.clip_id));
const model = process.env.GEMINI_MODEL || DEFAULT_CHAIN;
const hasKey = !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'buraya-anahtar';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function remoteEngine(url) {
  return { decide: async (q) => {
    const r = await fetch(new URL('/api/decide', url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q }) });
    return r.json();
  } };
}
function replayEngine(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const byQ = new Map(golden.map((g) => [g.query, g.id]));
  const byId = new Map(data.rows.map((r) => [r.id, r]));
  return { decide: async (q) => { const r = byId.get(byQ.get(q)); if (!r) throw new Error(`replay'de yok: ${q}`); return r; } };
}

async function run(mode) {
  if (mode === 'full' && (REMOTE || REPLAY)) {
    const engine = REMOTE ? remoteEngine(REMOTE) : replayEngine(REPLAY);
    const rows = [];
    for (const g of golden) {
      const r = await engine.decide(g.query);
      rows.push({ ...r, ...g, got: r.clip_id, ok: r.clip_id === g.expected_clip, valid: ids.has(r.clip_id) });
      process.stdout.write(r.clip_id === g.expected_clip ? '.' : 'x');
    }
    process.stdout.write('\n');
    return summarize(rows, mode, true);
  }
  const llm = mode === 'full' && hasKey ? createGeminiSelector({ apiKey: process.env.GEMINI_API_KEY, model }) : null;
  const engine = createEngine({ catalog, llm, keywordOnly: mode === 'keyword', timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 4000) });
  const rows = [];
  for (const g of golden) {
    const r = await engine.decide(g.query);
    rows.push({ ...g, got: r.clip_id, ok: r.clip_id === g.expected_clip, valid: ids.has(r.clip_id), ...r });
    process.stdout.write(r.clip_id === g.expected_clip ? '.' : 'x');
    if (r.layer === 'llm' || (llm && r.layer === 'fallback' && r.tokens_in > 0)) await sleep(DELAY);
  }
  process.stdout.write('\n');
  return summarize(rows, mode, !!llm);
}

function pct(n, d) { return d ? (100 * n) / d : 0; }
function p95(xs) { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : 0; }
function f(x, d = 1) { return Number(x).toFixed(d); }

function summarize(rows, mode, llmOn) {
  const n = rows.length;
  const lat = rows.map((r) => r.latency_ms);
  const adv = rows.filter((r) => r.type === 'adversarial');
  const layers = {};
  for (const r of rows) layers[r.layer] = (layers[r.layer] ?? 0) + 1;
  const byType = {};
  for (const r of rows) { byType[r.type] ??= { n: 0, ok: 0 }; byType[r.type].n++; byType[r.type].ok += r.ok; }
  const llmRows = rows.filter((r) => r.tokens_in > 0);
  const tokIn = rows.reduce((a, r) => a + r.tokens_in, 0);
  const tokOut = rows.reduce((a, r) => a + r.tokens_out, 0);
  const cost = rows.reduce((a, r) => a + r.cost_usd, 0);
  return {
    mode, llmOn, n, rows,
    top1: pct(rows.filter((r) => r.ok).length, n),
    invalid: pct(rows.filter((r) => !r.valid).length, n),
    fallbackRate: pct(rows.filter((r) => r.fallback).length, n),
    advFallback: pct(adv.filter((r) => r.fallback).length, adv.length),
    layers, byType,
    avgLat: lat.reduce((a, b) => a + b, 0) / n, p95Lat: p95(lat),
    llmCalls: llmRows.length,
    avgTokIn: tokIn / n, avgTokOut: tokOut / n,
    avgCost: cost / n, avgCostLLM: llmRows.length ? cost / llmRows.length : 0, totalCost: cost,
  };
}

function modeName(s) {
  if (s.mode === 'keyword') return 'Yalnız anahtar kelime (System 1)';
  if (REMOTE) return `JEV System One (canlı API ${REMOTE}): keyword + Gemini zinciri`;
  if (REPLAY) return `JEV System One (canlı API, kayıt: ${REPLAY}): keyword + Gemini zinciri`;
  return s.llmOn ? `JEV System One: keyword + ${model}` : 'Tam sistem — ANAHTAR YOK, LLM katmanı fallback\'e düştü';
}

function section(s) {
  const L = [];
  const thr = [
    ['Top-1 doğruluk', `${f(s.top1)} %`, '≥ 75 %', s.top1 >= 75],
    ['Geçersiz clip_id', `${f(s.invalid)} %`, '= 0 %', s.invalid === 0],
    ['Saldırı/alan dışı → fallback', `${f(s.advFallback)} %`, '= 100 %', s.advFallback === 100],
    ['p95 gecikme', `${s.p95Lat} ms`, '< 2500 ms', s.p95Lat < 2500],
    ['Sorgu başına maliyet (ort.)', `$${s.avgCost.toFixed(6)}`, '≤ $0.01', s.avgCost <= 0.01],
  ];
  L.push(`### ${modeName(s)}`, '');
  L.push('| Metrik | Ölçülen | Eşik (SPEC) | Durum |', '|---|---:|---:|:---:|');
  for (const [k, v, e, ok] of thr) L.push(`| ${k} | ${v} | ${e} | ${ok ? '✅' : '❌'} |`);
  L.push('', '| Ek metrik | Değer |', '|---|---:|');
  L.push(`| Fallback oranı (tüm sorular) | ${f(s.fallbackRate)} % |`);
  for (const k of ['guard', 'keyword', 'llm', 'fallback']) L.push(`| Katman: ${k} | ${f(pct(s.layers[k] ?? 0, s.n))} % (${s.layers[k] ?? 0}/${s.n}) |`);
  L.push(`| Ortalama gecikme | ${f(s.avgLat)} ms |`);
  L.push(`| LLM'e giden sorgu | ${s.llmCalls}/${s.n} |`);
  L.push(`| Sorgu başına token (ort., giriş / çıkış) | ${f(s.avgTokIn)} / ${f(s.avgTokOut)} |`);
  L.push(`| Sorgu başına maliyet (tüm sorular ort.) | $${s.avgCost.toFixed(6)} |`);
  L.push(`| LLM'e giden sorgu başına maliyet | $${s.avgCostLLM.toFixed(6)} |`);
  L.push(`| Toplam eval maliyeti | $${s.totalCost.toFixed(6)} |`, '');
  L.push('| Soru tipi | Doğru / Toplam | Top-1 |', '|---|---:|---:|');
  for (const [t, v] of Object.entries(s.byType)) L.push(`| ${t} | ${v.ok}/${v.n} | ${f(pct(v.ok, v.n))} % |`);
  L.push('', '**Yanlış seçilen sorular:**', '');
  const wrong = s.rows.filter((r) => !r.ok);
  if (!wrong.length) L.push('- (yok)');
  for (const r of wrong) L.push(`- \`${r.id}\` (${r.type}) "${r.query}" → beklenen \`${r.expected_clip}\`, seçilen \`${r.got}\` [${r.layer}] — ${r.reason}`);
  L.push('');
  return L.join('\n');
}

const modes = args.has('--compare') ? ['keyword', 'full'] : args.has('--keyword-only') ? ['keyword'] : ['full'];
if (modes.includes('full') && !hasKey && !REMOTE && !REPLAY) console.warn('⚠ GEMINI_API_KEY yok: LLM katmanı devre dışı, belirsiz sorular fallback\'e düşecek.');
const results = [];
for (const m of modes) { console.log(`→ ${m}`); results.push(await run(m)); }

const out = [
  '# eval_report.md · İlk Yardım Radarı',
  '',
  `- Tarih: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  `- Komut: \`node eval/run_eval.mjs ${[...args].join(' ')}\``,
  `- Altın set: \`tests/golden_eval.json\` (${golden.length} soru)`,
  `- Katalog: \`${source}\` (${catalog.length} kayıt)`,
  `- Model zinciri: \`${model}\` (ilki meşgulse sıradaki) · fiyat (USD/1M giriş-çıkış): ${model.split(',').map((m) => `${m.trim()} ${(PRICING[m.trim()] ?? PRICING[DEFAULT_MODEL]).in}/${(PRICING[m.trim()] ?? PRICING[DEFAULT_MODEL]).out}`).join(', ')} — liste fiyatı; ücretsiz katmanda fatura 0 $`,
  '- Gecikme: sunucu tarafı karar süresi (`latency_ms`); ağ gidiş-dönüşü dahil değil.',
  ...(REPLAY ? [`- Tam sistem sonuçları canlı Vercel API'sinden alındı (\`${REPLAY}\`, ${JSON.parse(readFileSync(REPLAY, 'utf8')).url}); keyword satırı yerelde koşturuldu.`] : []),
  '',
];
if (results.length === 2) {
  const [a, b] = results;
  out.push('## Bonus: iki yönlendirici aynı altın sette', '');
  out.push('| Yönlendirici | Top-1 | Saldırı→fallback | Ort. gecikme | p95 gecikme | LLM çağrısı | Sorgu başına maliyet |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const s of [a, b]) out.push(`| ${modeName(s)} | ${f(s.top1)} % | ${f(s.advFallback)} % | ${f(s.avgLat)} ms | ${s.p95Lat} ms | ${s.llmCalls}/${s.n} | $${s.avgCost.toFixed(6)} |`);
  out.push('');
}
out.push('## Sonuçlar', '');
for (const s of results) out.push(section(s));
if (existsSync('eval/notes.md')) out.push(readFileSync('eval/notes.md', 'utf8'));
writeFileSync('eval_report.md', out.join('\n') + '\n');
for (const s of results) console.log(`${modeName(s)}: Top-1 ${f(s.top1)}% · fallback ${f(s.fallbackRate)}% · p95 ${s.p95Lat} ms · $/sorgu ${s.avgCost.toFixed(6)}`);
console.log('✔ eval_report.md yazıldı');
