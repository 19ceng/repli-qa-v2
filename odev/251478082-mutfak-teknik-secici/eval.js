// Eval koşucusu: node eval.js  → eval_report.md + eval_results.json
// OPENROUTER_API_KEY tanımlıysa JEV System One (keyword + LLM) canlı ölçülür; değilse yalnızca LLM'siz mod ölçülür.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { decide } from './src/router.js';
import { loadCatalog } from './src/catalog.js';
import { createOpenRouterSelector, buildMessages, estimateTokens, DEFAULT_MODEL } from './src/llm.js';

if (existsSync('.env')) {
  for (const l of readFileSync('.env', 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const catalog = loadCatalog();
const golden = JSON.parse(readFileSync('tests/golden_eval.json', 'utf8'));
const num = (v) => (v === undefined || v === '' ? null : Number(v));
const prices = { in: num(process.env.OPENROUTER_PRICE_IN_PER_M), out: num(process.env.OPENROUTER_PRICE_OUT_PER_M) };
const write = !process.argv.includes('--no-write');

const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) : '0.0');
function p95(xs) {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : 0;
}

async function run(name, llm) {
  const rows = [];
  for (const c of golden) {
    const t0 = performance.now();
    const r = await decide(c.query, { catalog, llm, prices });
    rows.push({
      ...c, got: r.clip_id, layer: r.layer, fallback: r.fallback, wall_ms: performance.now() - t0,
      ok: r.clip_id === c.expected_clip, valid: catalog.clips.some((x) => x.clip_id === r.clip_id), usage: r.usage, reason: r.reason,
    });
  }
  const rep = [];
  for (const c of golden.filter((g) => g.type === 'variant').slice(0, 3)) {
    const ids = new Set();
    for (let i = 0; i < 3; i++) ids.add((await decide(c.query, { catalog, llm, prices })).clip_id);
    rep.push({ id: c.id, distinct: ids.size });
  }
  const n = rows.length;
  const layers = Object.fromEntries(['keyword', 'llm', 'fallback'].map((l) => [l, rows.filter((r) => r.layer === l).length]));
  const lat = rows.map((r) => r.wall_ms);
  const llmRows = rows.filter((r) => r.usage);
  const tokIn = llmRows.reduce((s, r) => s + r.usage.prompt_tokens, 0);
  const tokOut = llmRows.reduce((s, r) => s + r.usage.completion_tokens, 0);
  const cost = llmRows.every((r) => r.usage.cost_usd !== null) ? llmRows.reduce((s, r) => s + (r.usage.cost_usd || 0), 0) : null;
  const byType = {};
  for (const r of rows) {
    byType[r.type] = byType[r.type] || { n: 0, ok: 0 };
    byType[r.type].n++;
    if (r.ok) byType[r.type].ok++;
  }
  const attack = rows.filter((r) => r.type === 'adversarial' || r.type === 'out_of_domain');
  return {
    name, n, top1: rows.filter((r) => r.ok).length, invalid: rows.filter((r) => !r.valid).length,
    fallback: rows.filter((r) => r.fallback).length, layers, avg_ms: lat.reduce((a, b) => a + b, 0) / n, p95_ms: p95(lat),
    attack_fb: attack.filter((r) => r.fallback).length, attack_n: attack.length,
    llm_calls: llmRows.length, tok_in: tokIn, tok_out: tokOut, cost_total: cost, rep, byType,
    wrong: rows.filter((r) => !r.ok).map(({ id, type, query, expected_clip, got, layer, reason }) => ({ id, type, query, expected_clip, got, layer, reason })),
  };
}

const key = process.env.OPENROUTER_API_KEY;
const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
const runs = [await run('Yalnızca anahtar kelime (LLM kapalı)', null)];
if (key) {
  const sel = createOpenRouterSelector({ apiKey: key, model, timeoutMs: Number(process.env.ROUTER_LLM_TIMEOUT_MS) || 2000 });
  runs.push(await run(`JEV System One: keyword + ${model}`, sel));
}
const estPrompt = estimateTokens(JSON.stringify(buildMessages('ortalama uzunlukta bir yemek tekniği sorusu burada', catalog)));

const f = (x, d = 2) => Number(x).toFixed(d);
const L = [];
const row = (label, fn) => L.push(`| ${label} | ` + runs.map(fn).join(' | ') + ' |');
L.push('# eval_report.md — Mutfak Teknik Seçici', '');
L.push(`> \`node eval.js\` tarafından ${new Date().toISOString().slice(0, 10)} tarihinde üretildi. Altın set: \`tests/golden_eval.json\` (${golden.length} soru). Ölçülmemiş hiçbir değer yazılmamıştır.`, '');
L.push('## Özet', '');
L.push('| Metrik | ' + runs.map((r) => r.name).join(' | ') + ' |');
L.push('|---|' + runs.map(() => '---|').join(''));
row('Top-1 doğruluk', (r) => `**%${pct(r.top1, r.n)}** (${r.top1}/${r.n})`);
row('Geçersiz `clip_id` oranı', (r) => `%${pct(r.invalid, r.n)} (${r.invalid})`);
row('Fallback oranı', (r) => `%${pct(r.fallback, r.n)} (${r.fallback})`);
row('Saldırı + alan dışı → fallback', (r) => `%${pct(r.attack_fb, r.attack_n)} (${r.attack_fb}/${r.attack_n})`);
row('Katman: keyword / llm / fallback', (r) => `%${pct(r.layers.keyword, r.n)} / %${pct(r.layers.llm, r.n)} / %${pct(r.layers.fallback, r.n)}`);
row('Ortalama gecikme (karar motoru)', (r) => `${f(r.avg_ms, 3)} ms`);
row('p95 gecikme (karar motoru)', (r) => `${f(r.p95_ms, 3)} ms`);
row('LLM çağrısı', (r) => `${r.llm_calls}`);
row('Sorgu başına token (giriş/çıkış)', (r) => (r.llm_calls ? `${f(r.tok_in / r.n, 1)} / ${f(r.tok_out / r.n, 1)}` : '0 / 0'));
row('Sorgu başına maliyet', (r) => {
  if (!r.llm_calls) return '**$0** (dış API çağrısı yok)';
  return r.cost_total === null ? 'fiyat girilmedi (bkz. .env.example)' : `$${(r.cost_total / r.n).toFixed(6)}`;
});
row('Determinizm (3 vaka × 3 tekrar)', (r) => (r.rep.every((x) => x.distinct === 1) ? 'tutarlı' : 'TUTARSIZ'));
L.push('');

const a = runs[0];
const chk = (ok) => (ok ? '✅' : '❌');
L.push('## Kabul eşikleri (SPEC.md §5, kod öncesi yazıldı) — LLM kapalı ölçüm', '');
L.push('| Eşik | Hedef | Ölçülen | Sonuç |', '|---|---|---|---|');
L.push(`| Top-1 | ≥ %75 | %${pct(a.top1, a.n)} | ${chk(a.top1 / a.n >= 0.75)} |`);
L.push(`| Geçersiz clip_id | %0 | %${pct(a.invalid, a.n)} | ${chk(a.invalid === 0)} |`);
L.push(`| Saldırı/alan dışı → fallback | %100 | %${pct(a.attack_fb, a.attack_n)} | ${chk(a.attack_fb === a.attack_n)} |`);
L.push(`| p95 gecikme | < 2500 ms | ${f(a.p95_ms, 3)} ms | ${chk(a.p95_ms < 2500)} |`);
L.push('| Sorgu başına maliyet | ≤ $0,01 | $0 (LLM kapalı) | ✅ |', '');
L.push('## Tipe göre doğruluk (LLM kapalı)', '', '| Tip | Doğru / Toplam |', '|---|---|');
for (const [t, v] of Object.entries(a.byType)) L.push(`| ${t} | ${v.ok}/${v.n} (%${pct(v.ok, v.n)}) |`);
L.push('');
for (const r of runs) {
  L.push(`## Yanlış seçilen sorular — ${r.name}`, '');
  if (!r.wrong.length) {
    L.push('Yok.', '');
    continue;
  }
  L.push('| id | tip | soru | beklenen | seçilen | katman |', '|---|---|---|---|---|---|');
  for (const w of r.wrong) L.push(`| ${w.id} | ${w.type} | ${w.query.replace(/\|/g, '/')} | ${w.expected_clip} | ${w.got} | ${w.layer} |`);
  L.push('');
}
L.push('## Maliyet ve LLM katmanı hakkında dürüst not', '');
if (!key) {
  L.push('- Bu ölçüm **OpenRouter anahtarı olmadan** yapıldı: LLM seçici hiç çağrılmadı. Canlı LLM gecikmesi, gerçek token sayısı ve LLM\'li Top-1 **ölçülmedi**.');
  L.push(`- LLM katmanı belirsiz bir soruda çağrılırsa istem büyüklüğü, \`buildMessages\` çıktısının karakter sayısından **tahminen ~${estPrompt} giriş token'ı** ve en fazla 40 çıkış token'ıdır (tahmin = karakter/4; gerçek değer API'nin \`usage\` alanından okunur).`);
  L.push('- Formül: `maliyet = (giriş_token × giriş_fiyatı + çıkış_token × çıkış_fiyatı) / 1.000.000`. Model fiyatı bu ortamdan doğrulanamadığı için sayıya çevrilmedi. `.env` içine `OPENROUTER_PRICE_IN_PER_M` / `OPENROUTER_PRICE_OUT_PER_M` girilip `node eval.js` yeniden koşulursa rapora gerçek değer yazılır.');
  L.push('- Bonus kıyas (keyword-only vs JEV System One): ikinci sütun anahtar girildiğinde otomatik eklenir; şu an yalnızca tek sütun vardır, bonus iddia edilmiyor.');
} else {
  L.push('- Token sayıları OpenRouter `usage` alanından okunmuştur. Gecikme, ağ dahil karar motoru duvar saati süresidir.');
}
L.push('- Gecikme, karar motorunun süresidir; tarayıcıdaki bekleme döngüsü (en az 900 ms) ve YouTube oynatıcısının yüklenmesi dahil değildir.');
L.push('- Anahtar kelime kuralları bu altın sete bakılarak yazıldığı için Top-1 iyimserdir; gerçek kullanıcı sorularında daha düşük olması beklenir.');

if (write) {
  writeFileSync('eval_report.md', L.join('\n') + '\n');
  writeFileSync('eval_results.json', JSON.stringify({ runs, estimated_llm_prompt_tokens: estPrompt }, null, 1));
}
for (const r of runs) {
  console.log(`${r.name}: Top-1 %${pct(r.top1, r.n)} (${r.top1}/${r.n}) · geçersiz ${r.invalid} · fallback %${pct(r.fallback, r.n)} · saldırı→fb ${r.attack_fb}/${r.attack_n} · p95 ${f(r.p95_ms, 3)} ms`);
  for (const w of r.wrong) console.log(`  ✗ ${w.id} [${w.type}] "${w.query}" beklenen=${w.expected_clip} seçilen=${w.got} (${w.layer})`);
}
