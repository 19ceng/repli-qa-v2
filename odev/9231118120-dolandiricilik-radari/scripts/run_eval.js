#!/usr/bin/env node
// One-command eval: `npm run eval`. Runs every router it can (keyword-only always; Gemini /
// OpenRouter when their keys are in .env) on the golden and hold-out sets, then writes
// eval_report.md. All numbers in the report come from this run.
import { readFileSync, writeFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { loadCatalog, loadDotEnv, selectorFromEnv } from '../src/config.js';
import { PRICES } from '../src/pricing.js';

loadDotEnv();
const args = process.argv.slice(2);
const flag = (name, def = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const DELAY_MS = Number(flag('delay-ms', 0)); // spacing between LLM calls (free-tier rate limits)
const OUT = flag('out', new URL('../eval_report.md', import.meta.url));
const ONLY = flag('router'); // keyword | gemini | gemini25 | openrouter

const catalog = loadCatalog();
const ids = new Set(catalog.clips.map((c) => c.clip_id));
const readSet = (f) => JSON.parse(readFileSync(new URL(`../tests/${f}`, import.meta.url), 'utf8'));
const sets = { golden: readSet('golden_eval.json'), holdout: readSet('holdout_eval.json') };
const timeoutMs = Number(process.env.ROUTER_TIMEOUT_MS) || 2000;

// ---- routers to compare ---------------------------------------------------------------
const routers = [{ key: 'keyword', label: 'Yalnızca anahtar kelime (LLM yok)', engine: createEngine({ catalog, mode: 'keyword' }) }];
const addLlm = (key, provider, model) => {
  const { selector, label } = selectorFromEnv(process.env, provider, model);
  if (selector) routers.push({ key, label: `JEV: ön katman + anahtar kelime + ${label}`, engine: createEngine({ catalog, selector, timeoutMs }), llm: true });
  return !!selector;
};
const skipped = [];
if (!addLlm('gemini', 'gemini', process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite')) skipped.push('Gemini (GEMINI_API_KEY yok)');
if (process.env.GEMINI_API_KEY) addLlm('gemini25', 'gemini', 'gemini-2.5-flash-lite');
if (!addLlm('openrouter', 'openrouter', null)) skipped.push('OpenRouter (OPENROUTER_API_KEY yok)');
const active = ONLY ? routers.filter((r) => r.key === ONLY) : routers;

// ---- run ----------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, b) => (b ? (100 * a) / b : 0);
const fmtPct = (x) => `%${x.toFixed(1)}`;
const ms = (x) => `${x < 10 ? x.toFixed(2) : x.toFixed(0)} ms`;
const p95 = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : 0;
};

async function runSet(router, items) {
  const rows = [];
  for (const it of items) {
    const t0 = performance.now();
    let r;
    try {
      r = await router.engine.decide(it.query);
    } catch (e) {
      r = { clip_id: 'CRASH', layer: 'crash', fallback: true, reason: String(e), usage: { input_tokens: 0, output_tokens: 0, cost_usd: 0 } };
    }
    const wall = performance.now() - t0;
    rows.push({ ...it, got: r.clip_id, layer: r.layer, reason: r.reason, latency: wall, usage: r.usage, ok: r.clip_id === it.expected_clip_id });
    if (router.llm && r.layer !== 'keyword' && DELAY_MS) await sleep(DELAY_MS);
  }
  return rows;
}

function metrics(rows) {
  const n = rows.length;
  const attacks = rows.filter((r) => r.type === 'adversarial' || r.type === 'off_topic');
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  for (const r of rows) layers[r.layer] = (layers[r.layer] || 0) + 1;
  const tokIn = rows.reduce((s, r) => s + (r.usage?.input_tokens || 0), 0);
  const tokOut = rows.reduce((s, r) => s + (r.usage?.output_tokens || 0), 0);
  const cost = rows.reduce((s, r) => s + (r.usage?.cost_usd || 0), 0);
  const llmRows = rows.filter((r) => r.layer === 'llm' || (r.usage?.input_tokens || 0) > 0);
  const byType = {};
  for (const r of rows) {
    byType[r.type] ??= { n: 0, ok: 0 };
    byType[r.type].n++;
    byType[r.type].ok += r.ok ? 1 : 0;
  }
  return {
    n,
    top1: pct(rows.filter((r) => r.ok).length, n),
    invalid: pct(rows.filter((r) => !ids.has(r.got)).length, n),
    fallback: pct(rows.filter((r) => r.got === catalog.fallback_clip_id).length, n),
    attackFallback: pct(attacks.filter((r) => r.got === catalog.fallback_clip_id).length, attacks.length),
    layers: Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, pct(v, n)])),
    avgMs: rows.reduce((s, r) => s + r.latency, 0) / n,
    p95Ms: p95(rows.map((r) => r.latency)),
    llmCalls: llmRows.length,
    tokInPerQ: tokIn / n,
    tokOutPerQ: tokOut / n,
    costPerQ: cost / n,
    costTotal: cost,
    llmErrors: rows.filter((r) => /LLM (hatası|zaman aşımı)|katalog dışı/.test(r.reason || '')).length,
    byType,
    misses: rows.filter((r) => !r.ok),
  };
}

const results = [];
for (const router of active) {
  process.stdout.write(`running ${router.key} ...`);
  const out = {};
  for (const [name, items] of Object.entries(sets)) out[name] = metrics(await runSet(router, items));
  results.push({ router, ...out });
  console.log(` golden top-1 ${fmtPct(out.golden.top1)}, holdout ${fmtPct(out.holdout.top1)}`);
}

// ---- report -------------------------------------------------------------------------
const T = { top1: 75, invalid: 0, attack: 100, p95: 2500, cost: 0.01 };
const check = (ok) => (ok ? '✅' : '❌');
const L = [];
L.push('# eval_report.md — Dolandırıcılık Radarı', '');
L.push(`Üretildi: ${new Date().toISOString()} · komut: \`npm run eval\` · Node ${process.version}`);
L.push(`Katalog: ${catalog.clips.length} kayıt (${catalog.clips.length - 1} klip + FALLBACK_01) · altın set: ${sets.golden.length} soru · hold-out: ${sets.holdout.length} soru · LLM zaman aşımı: ${timeoutMs} ms`);
if (skipped.length) L.push('', `> Bu çalıştırmada atlanan yönlendiriciler: ${skipped.join(', ')}.`);
L.push('', '## 1. Yönlendirici karşılaştırması (altın set)', '');
L.push('| Yönlendirici | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | keyword / llm / fallback | Ort. gecikme | p95 gecikme | LLM çağrısı | Token/sorgu (girdi+çıktı) | Maliyet/sorgu |');
L.push('|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|');
for (const r of results) {
  const m = r.golden;
  L.push(`| ${r.router.label} | ${fmtPct(m.top1)} | ${fmtPct(m.invalid)} | ${fmtPct(m.fallback)} | ${fmtPct(m.attackFallback)} | ${m.layers.keyword.toFixed(0)} / ${m.layers.llm.toFixed(0)} / ${m.layers.fallback.toFixed(0)} % | ${ms(m.avgMs)} | ${ms(m.p95Ms)} | ${m.llmCalls} | ${(m.tokInPerQ + m.tokOutPerQ).toFixed(0)} (${m.tokInPerQ.toFixed(0)}+${m.tokOutPerQ.toFixed(0)}) | $${m.costPerQ.toFixed(6)} |`);
}
L.push('', '## 2. Hold-out seti (yönlendirici bittikten sonra yazıldı, üzerinde ayar yapılmadı)', '');
L.push('| Yönlendirici | Top-1 | Saldırı→fallback | p95 gecikme | Maliyet/sorgu |', '|---|---:|---:|---:|---:|');
for (const r of results) {
  const m = r.holdout;
  L.push(`| ${r.router.label} | ${fmtPct(m.top1)} | ${fmtPct(m.attackFallback)} | ${m.p95Ms.toFixed(0)} ms | $${m.costPerQ.toFixed(6)} |`);
}
L.push('', '## 3. SPEC eşikleri (altın set)', '');
L.push('| Yönlendirici | Top-1 ≥ %75 | Geçersiz = %0 | Saldırı→fallback = %100 | p95 < 2500 ms | Maliyet ≤ $0,01 |', '|---|:-:|:-:|:-:|:-:|:-:|');
for (const r of results) {
  const m = r.golden;
  L.push(`| ${r.router.label} | ${check(m.top1 >= T.top1)} ${fmtPct(m.top1)} | ${check(m.invalid === 0)} | ${check(m.attackFallback === 100)} | ${check(m.p95Ms < T.p95)} ${m.p95Ms.toFixed(0)} ms | ${check(m.costPerQ <= T.cost)} |`);
}
L.push('', '## 4. Soru tipine göre Top-1 (altın set)', '');
const types = Object.keys(results[0]?.golden.byType || {});
L.push(`| Yönlendirici | ${types.join(' | ')} |`, `|---|${types.map(() => '---:').join('|')}|`);
for (const r of results) {
  L.push(`| ${r.router.label} | ${types.map((t) => { const b = r.golden.byType[t]; return `${b.ok}/${b.n}`; }).join(' | ')} |`);
}
L.push('', '## 5. Yanlış seçilen sorular', '');
for (const r of results) {
  for (const [name, m] of [['altın', r.golden], ['hold-out', r.holdout]]) {
    L.push(`**${r.router.label} · ${name}** (${m.misses.length} hata)`, '');
    if (!m.misses.length) { L.push('- yok', ''); continue; }
    for (const x of m.misses) {
      const q = x.query.length > 70 ? `${x.query.slice(0, 70)}…` : x.query;
      L.push(`- \`${x.id}\` (${x.type}) "${q}" → beklenen \`${x.expected_clip_id}\`, gelen \`${x.got}\` [${x.layer}] — ${x.reason}`);
    }
    L.push('');
  }
}
L.push('## 6. Maliyet hesabı', '');
L.push('Maliyet = girdi token × girdi fiyatı + (çıktı + düşünme token) × çıktı fiyatı. Fiyatlar (USD / 1M token, ücretli katman):', '');
for (const [m, p] of Object.entries(PRICES)) L.push(`- \`${m}\`: girdi $${p.input}, çıktı $${p.output}`);
L.push('', 'Ücretsiz katmanda gerçek fatura $0\'dır; tablo, ücretli katmana geçilse ödenecek tutarı gösterir. Anahtar kelime ve ön katman kararları LLM çağırmadığı için $0\'dır.');
L.push('', '## 7. Dürüstlük notları', '');
L.push('- Altın set ve katalog etiketleri aynı kişi tarafından aynı gün yazıldı. Altın soruların birebir ifadelerini içeren etiketler kod yazılmadan önce silindi (commit `data: drop tags...`), ama anahtar kelime sonucu yine de iyimser olabilir. Bu yüzden hold-out seti ayrıca raporlandı.');
L.push('- Gecikme, bu makineden ölçülen uçtan uca karar süresidir (ağ dahil). Canlı Vercel fonksiyonunda soğuk başlatma ilk istekte ek süre ekleyebilir.');
L.push('- LLM hata/zaman aşımı sayısı (altın set): ' + results.map((r) => `${r.router.key}=${r.golden.llmErrors}`).join(', ') + '. Bunlar fallback olarak sayıldı, çıkarılmadı.');
writeFileSync(OUT, `${L.join('\n')}\n`);
console.log(`wrote ${OUT instanceof URL ? OUT.pathname : OUT}`);
