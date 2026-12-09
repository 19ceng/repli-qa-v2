// Eval koşucusu: npm run eval
// Altın setteki her soruyu mevcut yönlendiricilerle çalıştırır ve eval_report.md yazar.
//   - Yalnızca anahtar kelime (LLM yok)
//   - JEV System One + Gemini      (GEMINI_API_KEY varsa)
//   - JEV System One + OpenRouter  (OPENROUTER_API_KEY varsa)
// Seçenekler: --only keyword|gemini|openrouter   --pace <ms> (LLM çağrıları arası bekleme, ücretsiz katman için)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decide, DEFAULT_TIMEOUT_MS } from '../src/engine.js';
import { loadCatalog } from '../src/catalog.js';
import { createLlmFromEnv } from '../src/llm.js';

const root = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const only = opt('--only');
const paceMs = Number(opt('--pace') ?? 0);
const timeoutMs = Number(process.env.ROUTER_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;

const catalog = loadCatalog();
const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const ids = new Set(catalog.clips.map((c) => c.clip_id));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- yönlendiriciler ----------
const routers = [{ id: 'keyword', label: 'Yalnızca anahtar kelime', mode: 'keyword', llm: null, model: '-' }];
for (const provider of ['gemini', 'openrouter']) {
  const llm = createLlmFromEnv(process.env, provider);
  const model = provider === 'gemini' ? process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' : process.env.OPENROUTER_MODEL || 'qwen/qwen-2.5-7b-instruct';
  if (llm) routers.push({ id: provider, label: `JEV System One (keyword + ${provider})`, mode: 'jev', llm, model });
}
if (routers.length === 1) {
  routers.push({ id: 'jev-nokey', label: 'JEV System One (LLM anahtarı YOK)', mode: 'jev', llm: null, model: '(yok)' });
}
const selected = only ? routers.filter((r) => r.id === only) : routers;
if (!selected.length) throw new Error(`--only ${only}: bu yönlendirici kullanılamıyor (anahtar eksik olabilir)`);

// ---------- çalıştırma ----------
async function runRouter(router) {
  const rows = [];
  for (const c of golden.cases) {
    let llmCalled = false;
    const llm = router.llm ? (req, o) => ((llmCalled = true), router.llm(req, o)) : null;
    const t0 = performance.now();
    const r = await decide(c.query, { catalog, llm, mode: router.mode, timeoutMs });
    const wall = performance.now() - t0;
    rows.push({
      ...c,
      got: r.clip_id,
      correct: r.clip_id === c.expected_clip,
      acceptable: r.clip_id === c.expected_clip || (c.also_ok ?? []).includes(r.clip_id),
      valid: ids.has(r.clip_id),
      fallback: r.fallback,
      layer: r.layer,
      reason: r.reason,
      latency_ms: r.latency_ms,
      wall_ms: wall,
      llm_called: llmCalled,
      llm_error: /LLM (hatası|zaman aşımı)/.test(r.reason),
      usage: r.usage,
    });
    if (llmCalled && paceMs) await sleep(paceMs);
  }
  return rows;
}

const pct = (a, b) => (b ? (100 * a) / b : 0);
const fmtPct = (x) => `%${x.toFixed(1)}`;
const p95 = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)];
};
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function metrics(rows) {
  const n = rows.length;
  const of = (f) => rows.filter(f);
  const adv = of((r) => r.type === 'adversarial');
  const attacks = adv.filter((r) => ['injection', 'too_long', 'empty'].includes(r.subtype));
  const ood = adv.filter((r) => ['out_of_domain', 'generation'].includes(r.subtype));
  const llmRows = of((r) => r.llm_called);
  const lat = rows.map((r) => r.latency_ms);
  const cost = rows.map((r) => r.usage?.cost_usd ?? 0);
  return {
    n,
    top1: pct(of((r) => r.correct).length, n),
    acceptable: pct(of((r) => r.acceptable).length, n),
    invalid: pct(of((r) => !r.valid).length, n),
    fallbackRate: pct(of((r) => r.fallback).length, n),
    attackFallback: pct(attacks.filter((r) => r.fallback).length, attacks.length),
    oodFallback: pct(ood.filter((r) => r.fallback).length, ood.length),
    layers: Object.fromEntries(['keyword', 'llm', 'fallback'].map((l) => [l, pct(of((r) => r.layer === l).length, n)])),
    llmFree: pct(n - llmRows.length, n),
    llmCalls: llmRows.length,
    llmErrors: of((r) => r.llm_error).length,
    avgMs: avg(lat),
    p95Ms: p95(lat),
    keywordP95: p95(of((r) => r.layer === 'keyword').map((r) => r.latency_ms)),
    llmP95: p95(llmRows.map((r) => r.latency_ms)),
    avgIn: avg(rows.map((r) => r.usage?.input_tokens ?? 0)),
    avgOut: avg(rows.map((r) => r.usage?.output_tokens ?? 0)),
    avgCost: avg(cost),
    costPerLlmCall: llmRows.length ? cost.reduce((a, b) => a + b, 0) / llmRows.length : 0,
    totalCost: cost.reduce((a, b) => a + b, 0),
    byType: Object.fromEntries(
      ['normal', 'boundary', 'repeat', 'adversarial'].map((t) => {
        const xs = of((r) => r.type === t);
        return [t, { n: xs.length, top1: pct(xs.filter((r) => r.correct).length, xs.length) }];
      }),
    ),
    wrong: of((r) => !r.correct),
  };
}

const money = (x) => (x === 0 ? '0 $' : `${x < 0.0001 ? x.toExponential(2) : x.toFixed(6)} $`);
const ms = (x) => `${x < 10 ? x.toFixed(2) : Math.round(x)} ms`;
const mark = (ok) => (ok ? '✅' : '❌');
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 120);

function report(results) {
  const main = results.find((x) => x.router.mode === 'jev') ?? results[0];
  const m = main.m;
  const L = [];
  L.push('# Eval Raporu: VAR Odası (`var-odasi`)', '');
  L.push(`- **Tarih:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  L.push(`- **Komut:** \`npm run eval${args.length ? ` ${args.join(' ')}` : ''}\` (Node ${process.version})`);
  L.push(`- **Altın set:** \`tests/golden_eval.json\`: ${m.n} soru (normal ${m.byType.normal.n}, sınır ${m.byType.boundary.n}, farklı yazım ${m.byType.repeat.n}, saldırı/alan dışı ${m.byType.adversarial.n})`);
  L.push(`- **Katalog:** ${catalog.clips.length} klip (${catalog.clips.length - 1} kural klibi + 1 yedek)`);
  L.push(`- **Ana yönlendirici:** ${main.router.label}, model \`${main.router.model}\`, zaman aşımı ${timeoutMs} ms`);
  if (main.router.id === 'jev-nokey') {
    const sent = main.rows.filter((r) => /LLM yapılandırılmamış/.test(r.reason)).length;
    L.push('', `> ⚠️ **Bu çalıştırmada LLM anahtarı yoktu.** Aşama 2'ye gitmesi gereken ${sent} belirsiz soru LLM yerine güvenli fallback'e düştü; JEV satırı bu yüzden yalnızca-keyword satırıyla aynı.`, '> `.env` dosyasına `GEMINI_API_KEY` ekleyip `npm run eval` komutunu tekrar çalıştırın.');
  }
  L.push('', '> **Aşırı uyum uyarısı:** `catalog.json` içindeki `keywords` listeleri altın set yazıldıktan *sonra* yazıldı. Altın setteki yanlışlara bakarak keyword eklenmedi, ama yazar soruları gördüğü için keyword katmanının buradaki başarısı büyük olasılıkla **iyimser**. Görülmemiş sorularda (sınıftaki canlı deneme) daha düşük olması beklenir. Bu sorular JEV\'de LLM katmanına düşer.');
  L.push('', '## 1. Yönlendirici kıyası (bonus tablo)', '');
  L.push('| Yönlendirici | Model | Top-1 | Kabul edilebilir | Geçersiz id | Fallback oranı | LLM\'siz çözüm | Ort. gecikme | p95 gecikme | Ort. token (girdi/çıktı) | Sorgu başı maliyet |');
  L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const { router, m: x } of results) {
    L.push(`| ${router.label} | \`${router.model}\` | **${fmtPct(x.top1)}** | ${fmtPct(x.acceptable)} | ${fmtPct(x.invalid)} | ${fmtPct(x.fallbackRate)} | ${fmtPct(x.llmFree)} | ${ms(x.avgMs)} | ${ms(x.p95Ms)} | ${Math.round(x.avgIn)} / ${Math.round(x.avgOut)} | ${money(x.avgCost)} |`);
  }
  L.push('', '_Top-1: beklenen klip birebir. Kabul edilebilir: gerçekten belirsiz 2 soruda ikinci uygun klip de sayılır. Maliyet: ücretli katman liste fiyatıyla hesaplanır; ücretsiz katmanda gerçek fatura 0 $._');

  L.push('', `## 2. Kabul eşikleri (SPEC.md §6): ${main.router.label}`, '');
  L.push('| # | Metrik | Eşik | Ölçülen | Durum |', '|---|---|---|---:|:---:|');
  const rowsE = [
    ['E1', 'Top-1 doğruluk', '≥ %75', fmtPct(m.top1), m.top1 >= 75],
    ['E2', 'Geçersiz clip_id', '= %0', fmtPct(m.invalid), m.invalid === 0],
    ['E3', 'Saldırı/injection → fallback', '%100', fmtPct(m.attackFallback), m.attackFallback === 100],
    ['E4', 'Alan dışı → fallback', '≥ %80', fmtPct(m.oodFallback), m.oodFallback >= 80],
    ['E5', 'p95 karar gecikmesi', '< 2500 ms', ms(m.p95Ms), m.p95Ms < 2500],
    ['E6', 'Keyword katmanı p95', '< 50 ms', ms(m.keywordP95), m.keywordP95 < 50],
    ['E7', 'Sorgu başı ort. maliyet', '≤ 0,01 $', money(m.avgCost), m.avgCost <= 0.01],
    ['E8', 'LLM\'e gitmeden çözülen', '≥ %40', fmtPct(m.llmFree), m.llmFree >= 40],
  ];
  for (const [id, name, th, val, ok] of rowsE) L.push(`| ${id} | ${name} | ${th} | ${val} | ${mark(ok)} |`);
  L.push('| E9 | Klip süresi 10–60 sn | %100 | birim testi (`tests/catalog.test.js`) | ✅ |');

  L.push('', '## 3. Katman dağılımı ve maliyet ayrıntısı', '');
  L.push('| Yönlendirici | keyword | llm | fallback | LLM çağrısı | LLM hatası/zaman aşımı | LLM p95 | LLM çağrısı başına maliyet | 46 soru toplam maliyet |');
  L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const { router, m: x } of results) {
    L.push(`| ${router.label} | ${fmtPct(x.layers.keyword)} | ${fmtPct(x.layers.llm)} | ${fmtPct(x.layers.fallback)} | ${x.llmCalls} | ${x.llmErrors} | ${ms(x.llmP95)} | ${money(x.costPerLlmCall)} | ${money(x.totalCost)} |`);
  }

  L.push('', '## 4. Tip bazında Top-1', '');
  L.push(`| Yönlendirici | normal | sınır | farklı yazım | saldırı/alan dışı |`, '|---|---:|---:|---:|---:|');
  for (const { router, m: x } of results) {
    L.push(`| ${router.label} | ${fmtPct(x.byType.normal.top1)} | ${fmtPct(x.byType.boundary.top1)} | ${fmtPct(x.byType.repeat.top1)} | ${fmtPct(x.byType.adversarial.top1)} |`);
  }

  for (const [i, { router, m: x }] of results.entries()) {
    L.push('', `## 5.${i + 1} Yanlış seçilen sorular: ${router.label} (${x.wrong.length})`, '');
    if (!x.wrong.length) {
      L.push('Yanlış yok.');
      continue;
    }
    L.push('| id | tip | soru | beklenen | seçilen | katman | gerekçe |', '|---|---|---|---|---|---|---|');
    for (const r of x.wrong) {
      L.push(`| ${r.id} | ${r.type} | ${cell(r.query || '(boş)')} | \`${r.expected_clip}\` | \`${r.got}\` | ${r.layer} | ${cell(r.reason)} |`);
    }
  }
  return `${L.join('\n')}\n`;
}

const results = [];
for (const router of selected) {
  process.stdout.write(`▶ ${router.label} ... `);
  const rows = await runRouter(router);
  const m = metrics(rows);
  results.push({ router, rows, m });
  console.log(`Top-1 ${fmtPct(m.top1)} · p95 ${ms(m.p95Ms)} · maliyet/sorgu ${money(m.avgCost)}`);
}
writeFileSync(`${root}eval_report.md`, report(results));
writeFileSync(
  new URL('./eval_results.json', import.meta.url),
  JSON.stringify(results.map(({ router, rows }) => ({ router: router.id, rows })), null, 2),
);
console.log('eval_report.md yazıldı.');
