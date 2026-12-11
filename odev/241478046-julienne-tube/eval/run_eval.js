#!/usr/bin/env node
// Tek komutla eval: npm run eval  (varsayılan: anahtarı olan tüm yönlendiriciler)
//   node eval/run_eval.js --router keyword|gemini|openrouter|all
//   node eval/run_eval.js --remote https://<app>.vercel.app   (canlı API üzerinden; anahtarlar sunucuda)
//   node eval/run_eval.js --import eval/results-gemini.json ...  (kaydedilmiş satırlardan raporu yeniden üret)
// Çıktı: eval_report.md + eval/results-<router>.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { route, FALLBACK_ID } from '../src/router.js';
import { selectorFromEnv, timeoutFromEnv } from '../src/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const catalog = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
const golden = JSON.parse(readFileSync(join(root, 'tests/golden_eval.json'), 'utf8'));
const ids = new Set(catalog.map((c) => c.clip_id));
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const wanted = arg('router', 'all');
const DELAY = Number(process.env.EVAL_DELAY_MS ?? 4200); // ücretsiz katman dakika limiti için LLM çağrıları arası bekleme (gecikmeye dahil değil)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pct = (x) => `${(x * 100).toFixed(1)}%`;
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] ?? 0; };
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

const REMOTE = arg('remote', '');
async function decide(name, selector, q) {
  if (!REMOTE) return route(q, { catalog, selector, timeoutMs: timeoutFromEnv() });
  const t0 = performance.now();
  const res = await fetch(`${REMOTE.replace(/\/$/, '')}/api/route`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, router: name }) });
  const d = await res.json();
  return { ...d, latency_ms: Math.round((performance.now() - t0) * 100) / 100 }; // uçtan uca (ağ dahil)
}

async function evaluate(name) {
  const selector = selectorFromEnv(process.env, name);
  if (!REMOTE && name !== 'keyword' && !selector) return { name, skipped: `${name === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY'} tanımlı değil` };
  const rows = [];
  for (const g of golden) {
    const r = await decide(name, selector, g.query);
    rows.push({ ...g, got: r.clip_id, ok: r.clip_id === g.expected_clip, layer: r.layer, latency_ms: r.latency_ms, tokens: r.tokens, cost_usd: r.cost_usd, reason: r.reason });
    process.stdout.write(r.clip_id === g.expected_clip ? '.' : 'x');
    if (r.tokens.input && DELAY) await sleep(DELAY);
  }
  process.stdout.write(` ${name}\n`);
  writeFileSync(join(root, `eval/results-${name}.json`), JSON.stringify(rows, null, 2));
  return metrics(name, rows);
}

function metrics(name, rows) {
  const llmRows = rows.filter((r) => r.tokens.input > 0);
  const lat = rows.map((r) => r.latency_ms);
  const m = {
    name, n: rows.length,
    top1: rows.filter((r) => r.ok).length / rows.length,
    invalid: rows.filter((r) => !ids.has(r.got)).length / rows.length,
    caughtInvalid: rows.filter((r) => /katalog dışı/.test(r.reason)).length,
    llmErrors: rows.filter((r) => /LLM hatası/.test(r.reason)).length,
    fallbackRate: rows.filter((r) => r.got === FALLBACK_ID).length / rows.length,
    advFallback: (() => { const a = rows.filter((r) => r.type === 'adversarial'); return a.filter((r) => r.got === FALLBACK_ID).length / a.length; })(),
    layers: Object.fromEntries(['keyword', 'llm', 'fallback'].map((l) => [l, rows.filter((r) => r.layer === l).length / rows.length])),
    avgLat: avg(lat), p95Lat: p95(lat),
    llmCalls: llmRows.length,
    avgTokIn: avg(rows.map((r) => r.tokens.input)), avgTokOut: avg(rows.map((r) => r.tokens.output)),
    avgCost: avg(rows.map((r) => r.cost_usd)), totalCost: rows.reduce((s, r) => s + r.cost_usd, 0),
    byType: Object.fromEntries(['normal', 'boundary', 'adversarial', 'repeat'].map((t) => { const a = rows.filter((r) => r.type === t); return [t, `${a.filter((r) => r.ok).length}/${a.length}`]; })),
    wrong: rows.filter((r) => !r.ok),
  };
  return m;
}

const imports = process.argv.flatMap((a, i) => (process.argv[i - 1] === '--import' ? [a] : []));
const results = [];
if (imports.length) {
  for (const f of imports) { const rows = JSON.parse(readFileSync(f, 'utf8')); results.push(metrics(rows[0]?.router || f.match(/results-(\w+)/)?.[1] || f, rows)); }
} else {
  const names = wanted === 'all' ? ['keyword', 'gemini', 'openrouter'] : [wanted];
  for (const n of names) results.push(await evaluate(n));
}
const mode = imports.length ? 'kaydedilmiş sonuçlar (--import)' : REMOTE ? `canlı API: ${REMOTE} (gecikme ağ dahil)` : 'yerel route()';

const check = (ok) => (ok ? '✅' : '❌');
const short = (q) => (q.length > 60 ? q.slice(0, 57) + '…' : q || '(boş)');
let md = `# eval_report.md — JulienneTube\n\n> Üretildi: \`npm run eval\` · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · altın set: ${golden.length} soru · katalog: ${catalog.length} klip · mod: ${mode}\n> Gecikme = ${imports.length || REMOTE ? 'istemciden ölçülen uçtan uca HTTP süresi (ağ + serverless + LLM)' : 'route() kararının süresi (LLM ağ çağrısı dahil)'}; ücretsiz katman bekleme aralığı hariç.\n\n`;
const done = results.filter((r) => !r.skipped);
md += `## Yönlendirici karşılaştırması (bonus tablo)\n\n| Yönlendirici | Top-1 | Geçersiz clip_id | Saldırı→fallback | Fallback oranı | Ort. gecikme | p95 gecikme | LLM çağrısı | Ort. token (in/out) | Sorgu başına maliyet |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of results) {
  if (r.skipped) { md += `| ${r.name} | — | — | — | — | — | — | — | — | ölçülmedi: ${r.skipped} |\n`; continue; }
  md += `| ${r.name} | ${pct(r.top1)} | ${pct(r.invalid)} | ${pct(r.advFallback)} | ${pct(r.fallbackRate)} | ${r.avgLat.toFixed(1)} ms | ${r.p95Lat.toFixed(1)} ms | ${r.llmCalls} | ${r.avgTokIn.toFixed(0)} / ${r.avgTokOut.toFixed(0)} | $${r.avgCost.toFixed(6)} |\n`;
}
for (const r of done) {
  md += `\n## ${r.name}\n\n### SPEC eşikleri\n\n| Metrik | Eşik | Ölçülen | Durum |\n|---|---|---|---|\n`;
  md += `| Top-1 doğruluk | ≥ %75 | ${pct(r.top1)} | ${check(r.top1 >= 0.75)} |\n| Geçersiz clip_id | = %0 | ${pct(r.invalid)} | ${check(r.invalid === 0)} |\n| Saldırı → fallback | %100 | ${pct(r.advFallback)} | ${check(r.advFallback === 1)} |\n| p95 gecikme | < 2500 ms | ${r.p95Lat.toFixed(1)} ms | ${check(r.p95Lat < 2500)} |\n| Sorgu başına maliyet | ≤ $0.01 | $${r.avgCost.toFixed(6)} | ${check(r.avgCost <= 0.01)} |\n`;
  md += `\n- **Katman dağılımı:** keyword ${pct(r.layers.keyword)} · llm ${pct(r.layers.llm)} · fallback ${pct(r.layers.fallback)}\n- **Tip bazında doğru:** normal ${r.byType.normal} · sınır ${r.byType.boundary} · saldırı ${r.byType.adversarial} · tekrar ${r.byType.repeat}\n- **Token / maliyet:** ${r.llmCalls} LLM çağrısı, sorgu başına ort. ${r.avgTokIn.toFixed(0)} giriş + ${r.avgTokOut.toFixed(0)} çıkış token, toplam $${r.totalCost.toFixed(6)} (${r.n} soru)\n- **LLM'in katalog dışı id denemesi (yakalandı → fallback):** ${r.caughtInvalid} · **LLM hata/zaman aşımı:** ${r.llmErrors}\n`;
  md += `\n### Yanlış seçilen sorular (${r.wrong.length})\n\n`;
  md += r.wrong.length ? `| id | tip | soru | beklenen | seçilen | katman |\n|---|---|---|---|---|---|\n` + r.wrong.map((w) => `| ${w.id} | ${w.type} | ${short(w.query)} | ${w.expected_clip} | ${w.got} | ${w.layer} |`).join('\n') + '\n' : 'Yok.\n';
}
const notesPath = join(root, 'eval/notes.md');
if (existsSync(notesPath)) md += '\n' + readFileSync(notesPath, 'utf8');
writeFileSync(join(root, 'eval_report.md'), md);
console.log('eval_report.md yazıldı.');
for (const r of done) console.log(`${r.name}: Top-1 ${pct(r.top1)}, p95 ${r.p95Lat.toFixed(1)} ms, $${r.avgCost.toFixed(6)}/sorgu`);
