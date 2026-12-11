// Tek komut: npm run eval            (yalnızca keyword, çevrimdışı)
//            npm run eval:llm        (keyword + LLM; GEMINI_API_KEY ve/veya OPENROUTER_API_KEY gerekir)
import { readFileSync, writeFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { createGeminiSelector } from '../src/llm_gemini.js';
import { createOpenRouterSelector } from '../src/llm_openrouter.js';

try { for (const l of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
} } catch { /* .env yok */ }

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const catalog = read('../catalog.json');
const golden = read('../tests/golden_eval.json');
const useLlm = process.argv.includes('--llm');

const routers = [{ name: 'JEV System One — yalnızca anahtar kelime (LLM yok)', llm: null }];
if (useLlm) {
  const g = createGeminiSelector();
  const o = createOpenRouterSelector();
  if (g) routers.push({ name: `Keyword + ${g.name}`, llm: g });
  if (o) routers.push({ name: `Keyword + ${o.name}`, llm: o });
  if (!g && !o) console.warn('UYARI: --llm verildi ama API anahtarı yok; LLM yönlendiriciler atlandı.');
}

const pct = (x, n) => (n ? ((100 * x) / n).toFixed(1) : '0.0') + '%';
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] ?? 0; };

async function run(router) {
  const eng = createEngine({ catalog, llm: router.llm });
  const rows = [];
  for (const g of golden) {
    const r = await eng.decide(g.question);
    rows.push({ ...g, got: r.clip_id, layer: r.layer, ms: r.latency_ms, reason: r.reason, usage: r.usage });
    if (router.llm) await new Promise((res) => setTimeout(res, 150)); // ücretsiz katman hız sınırı
  }
  const n = rows.length;
  const ids = new Set(catalog.map((c) => c.clip_id));
  const wrong = rows.filter((r) => r.got !== r.expected_clip_id);
  const byCat = {};
  for (const r of rows) {
    byCat[r.category] ??= { n: 0, ok: 0 };
    byCat[r.category].n++;
    if (r.got === r.expected_clip_id) byCat[r.category].ok++;
  }
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  rows.forEach((r) => layers[r.layer]++);
  const inTok = rows.reduce((s, r) => s + (r.usage?.input_tokens ?? 0), 0);
  const outTok = rows.reduce((s, r) => s + (r.usage?.output_tokens ?? 0), 0);
  const cost = rows.reduce((s, r) => s + (r.usage?.cost_usd ?? 0), 0);
  const lat = rows.map((r) => r.ms);
  return {
    router, rows, n, wrong, byCat, layers, inTok, outTok, cost,
    top1: (n - wrong.length) / n,
    userInvalid: rows.filter((r) => !ids.has(r.got)).length,
    rawInvalid: rows.filter((r) => r.reason.startsWith('invalid_clip_id')).length,
    llmErrors: rows.filter((r) => r.reason.startsWith('llm_error')).length,
    meanMs: lat.reduce((a, b) => a + b, 0) / n, p95Ms: p95(lat),
  };
}

const results = [];
for (const r of routers) results.push(await run(r));

const L = [];
L.push('# eval_report.md', '', `Altın set: ${golden.length} soru · katalog: ${catalog.length} klip · üretim: ${new Date().toISOString()}`, '');
L.push('## Yönlendirici karşılaştırması (bonus)', '');
L.push('| Yönlendirici | Top-1 | Geçersiz clip_id (kullanıcıya ulaşan) | Fallback oranı | Ort. gecikme | p95 gecikme | Sorgu başına maliyet |');
L.push('|---|---|---|---|---|---|---|');
for (const x of results) {
  L.push(`| ${x.router.name} | ${pct(x.n - x.wrong.length, x.n)} | ${pct(x.userInvalid, x.n)} | ${pct(x.layers.fallback, x.n)} | ${x.meanMs.toFixed(1)} ms | ${x.p95Ms} ms | $${(x.cost / x.n).toFixed(6)} |`);
}
for (const x of results) {
  L.push('', `## ${x.router.name}`, '');
  L.push(`- Top-1: **${pct(x.n - x.wrong.length, x.n)}** (${x.n - x.wrong.length}/${x.n})`);
  L.push(`- Kullanıcıya ulaşan geçersiz clip_id: **${pct(x.userInvalid, x.n)}** · LLM'in ham geçersiz clip_id sayısı (fallback'e çevrildi): ${x.rawInvalid} · LLM hata/zaman aşımı: ${x.llmErrors}`);
  L.push(`- Fallback oranı: ${pct(x.layers.fallback, x.n)}`);
  L.push(`- Katman dağılımı: keyword ${pct(x.layers.keyword, x.n)} / llm ${pct(x.layers.llm, x.n)} / fallback ${pct(x.layers.fallback, x.n)}`);
  L.push(`- Gecikme: ortalama ${x.meanMs.toFixed(1)} ms, p95 ${x.p95Ms} ms`);
  L.push(`- Token/sorgu: giriş ${(x.inTok / x.n).toFixed(0)}, çıkış ${(x.outTok / x.n).toFixed(0)} · Maliyet/sorgu: $${(x.cost / x.n).toFixed(6)} (toplam $${x.cost.toFixed(5)})`);
  L.push('', '| Kategori | Doğru / Toplam |', '|---|---|');
  for (const [c, v] of Object.entries(x.byCat)) L.push(`| ${c} | ${v.ok} / ${v.n} (${pct(v.ok, v.n)}) |`);
  L.push('', '### Yanlış seçilen sorular', '');
  if (!x.wrong.length) L.push('_Yok._');
  else {
    L.push('| Soru | Beklenen | Gelen | Katman | Gerekçe |', '|---|---|---|---|---|');
    for (const w of x.wrong) L.push(`| ${JSON.stringify(w.question)} | ${w.expected_clip_id} | ${w.got} | ${w.layer} | ${w.reason.replace(/\|/g, '/')} |`);
  }
}
L.push('', '## Notlar', '',
  '- Altın set ile etiketler aynı kişi tarafından yazıldı; keyword Top-1 değeri bu yüzden **iyimser** olabilir. Gerçek genelleme için başkasına yazdırılan sorularla tekrar ölçün.',
  '- Maliyet, `.env` içindeki `*_PRICE_IN_PER_M` / `*_PRICE_OUT_PER_M` değerlerine ve API\'nin döndürdüğü token sayılarına göre hesaplanır. LLM çalıştırılmadıysa 0 görünür.');
writeFileSync(new URL('../eval_report.md', import.meta.url), L.join('\n') + '\n');
console.log('eval_report.md yazıldı');
for (const x of results) {
  const errs = [...new Set(x.rows.filter((r) => r.reason.startsWith('llm_error')).map((r) => r.reason))];
  if (errs.length) console.log('  HATA SEBEPLERİ: ' + errs.join(' | '));
  console.log(`- ${x.router.name}: Top-1 ${pct(x.n - x.wrong.length, x.n)} · LLM hata/zaman aşımı: ${x.llmErrors} · katman keyword/llm/fallback: ${x.layers.keyword}/${x.layers.llm}/${x.layers.fallback} · p95 ${x.p95Ms} ms · maliyet/sorgu $${(x.cost / x.n).toFixed(6)}`);
}
