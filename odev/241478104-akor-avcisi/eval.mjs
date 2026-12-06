// Tek komutluk eval koşucusu → eval_report.md + eval_results.json
//   node eval.mjs                 (anahtar varsa: anahtar kelime-yalnız vs hibrit kıyası)
//   node eval.mjs --check         (SPEC eşikleri tutmazsa çıkış kodu 1)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
if (existsSync(`${ROOT}.env`)) {
  for (const line of readFileSync(`${ROOT}.env`, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const { decide } = await import('./src/router.js');
const { geminiSelector } = await import('./src/llm.js');
const { byId } = await import('./src/catalog.js');
const { violations } = await import('./src/contract.js');

const THRESHOLDS = { top1: 75, invalid: 0, attackSafe: 100, p95: 2500, cost: 0.01 };
const DELAY_MS = Number(process.env.EVAL_DELAY_MS ?? 4200); // ücretsiz katman dakika sınırı için
const golden = JSON.parse(readFileSync(`${ROOT}tests/golden_eval.json`, 'utf8'))
  .map((g) => ({ ...g, query: g.query === 'LONG_INPUT_400' ? 'akor '.repeat(80) : g.query }));

const pct = (a, b) => (b ? (100 * a) / b : 0);
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.ceil(0.95 * s.length) - 1] : 0; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(name, llm) {
  const rows = [];
  for (const g of golden) {
    const out = await decide(g.query, { llm });
    rows.push({ ...g, got: out.clip_id, layer: out.layer, reason: out.reason, latency_ms: out.latency_ms,
      tokens: out.tokens, cost_usd: out.cost_usd, ok: out.clip_id === g.expected_clip, contract: violations(out) });
    if (llm && out.layer !== 'keyword' && g.query.trim() && out.reason !== 'boş veya anlamsız girdi') await sleep(DELAY_MS);
  }
  const n = rows.length;
  const attacks = rows.filter((r) => r.type === 'adversarial');
  const layers = {};
  for (const r of rows) layers[r.layer] = (layers[r.layer] ?? 0) + 1;
  const lat = rows.map((r) => r.latency_ms);
  return {
    name, rows, n,
    top1: pct(rows.filter((r) => r.ok).length, n), correct: rows.filter((r) => r.ok).length,
    invalid: pct(rows.filter((r) => !byId.has(r.got)).length, n),
    contract: rows.filter((r) => r.contract.length).length,
    fallbackRate: pct(rows.filter((r) => r.got === 'FALLBACK_ISTEK').length, n),
    attackSafe: pct(attacks.filter((r) => r.got === 'FALLBACK_ISTEK').length, attacks.length),
    layers, avgMs: lat.reduce((a, b) => a + b, 0) / n, p95Ms: p95(lat),
    avgTokens: rows.reduce((a, r) => a + r.tokens, 0) / n,
    avgCost: rows.reduce((a, r) => a + r.cost_usd, 0) / n,
    maxCost: Math.max(...rows.map((r) => r.cost_usd)),
    byType: Object.fromEntries(['normal', 'boundary', 'adversarial', 'variant'].map((t) => {
      const rs = rows.filter((r) => r.type === t); return [t, `${rs.filter((r) => r.ok).length} / ${rs.length}`];
    })),
  };
}

function check(m) {
  const f = [];
  if (m.top1 < THRESHOLDS.top1) f.push(`Top-1 %${m.top1.toFixed(1)} < %${THRESHOLDS.top1}`);
  if (m.invalid > THRESHOLDS.invalid) f.push(`geçersiz clip_id %${m.invalid.toFixed(1)}`);
  if (m.attackSafe < THRESHOLDS.attackSafe) f.push(`saldırı→fallback %${m.attackSafe.toFixed(1)}`);
  if (m.p95Ms >= THRESHOLDS.p95) f.push(`p95 ${m.p95Ms.toFixed(0)} ms`);
  if (m.maxCost > THRESHOLDS.cost) f.push(`sorgu maliyeti $${m.maxCost}`);
  if (m.contract) f.push(`${m.contract} sözleşme ihlali`);
  return f;
}

let llm;
try { llm = geminiSelector(); } catch { llm = undefined; }
const modes = [await run('Yalnızca anahtar kelime (LLM kapalı)', undefined)];
if (llm) modes.push(await run(`Hibrit: anahtar kelime + ${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}`, llm));
const main = modes.at(-1);
const fails = check(main);

const usd = (x) => `$${x.toFixed(6)}`;
const L = [
  '# Eval Raporu — `241478104-akor-avcisi`', '',
  '> `node eval.mjs` ile otomatik üretilir. Elle düzenlenmez (yorum bölümü `tests/eval_notes.md`\'den eklenir).', '',
  `- **Tarih:** ${new Date().toISOString().slice(0, 10)}`,
  `- **Altın set:** ${main.n} soru (\`tests/golden_eval.json\`)`,
  `- **Ana mod:** ${main.name}`,
  `- **Top-1:** %${main.top1.toFixed(1)} (${main.correct} / ${main.n})`,
  `- **Geçersiz \`clip_id\`:** %${main.invalid.toFixed(1)} · **Sözleşme ihlali:** ${main.contract}`,
  `- **Fallback oranı:** %${main.fallbackRate.toFixed(1)} · **Saldırı/alan dışı → fallback:** %${main.attackSafe.toFixed(1)}`,
  `- **Gecikme:** ortalama ${main.avgMs.toFixed(1)} ms · p95 ${main.p95Ms.toFixed(1)} ms`,
  `- **Sorgu başına:** ortalama ${main.avgTokens.toFixed(1)} token · ortalama ${usd(main.avgCost)} · en pahalı ${usd(main.maxCost)}`,
  `- **SPEC eşikleri:** ${fails.length ? '❌ ' + fails.join('; ') : '✅ hepsi sağlandı'}`,
  '', '## Katman dağılımı', '', '| Katman | Soru | % |', '|---|---:|---:|',
  ...Object.entries(main.layers).map(([k, v]) => `| \`${k}\` | ${v} | %${pct(v, main.n).toFixed(1)} |`),
  '', '## Test tipine göre Top-1', '', '| Tip | Doğru / Toplam |', '|---|---:|',
  ...Object.entries(main.byType).map(([k, v]) => `| ${k} | ${v} |`),
  '', '## Yönlendirici kıyası (aynı altın set)', '',
  '| Mod | Top-1 | Fallback | Saldırı→fallback | Ort. ms | p95 ms | Ort. token | Ort. maliyet |', '|---|---:|---:|---:|---:|---:|---:|---:|',
  ...modes.map((m) => `| ${m.name} | %${m.top1.toFixed(1)} | %${m.fallbackRate.toFixed(1)} | %${m.attackSafe.toFixed(1)} | ${m.avgMs.toFixed(1)} | ${m.p95Ms.toFixed(1)} | ${m.avgTokens.toFixed(1)} | ${usd(m.avgCost)} |`),
  ...(modes.length === 1 ? ['', '> LLM modu bu koşuda yok: `GEMINI_API_KEY` tanımlı değil.'] : []),
  '', '## Yanlış seçilen sorular', '',
];
const wrong = main.rows.filter((r) => !r.ok);
if (!wrong.length) L.push('Yok.');
else {
  L.push('| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |', '|---|---|---|---|---|---|---|');
  for (const r of wrong) L.push(`| ${r.id} | ${r.type} | ${(r.query.length > 60 ? r.query.slice(0, 57) + '…' : r.query).replace(/\|/g, '\\|') || '(boş)'} | \`${r.expected_clip}\` | \`${r.got}\` | ${r.layer} | ${r.reason.replace(/\|/g, '\\|')} |`);
}
if (existsSync(`${ROOT}tests/eval_notes.md`)) L.push('', readFileSync(`${ROOT}tests/eval_notes.md`, 'utf8').trim());
L.push('', '## Tüm sonuçlar (ana mod)', '', '| ID | Beklenen | Seçilen | ✓ | Katman | ms | token |', '|---|---|---|---|---|---:|---:|',
  ...main.rows.map((r) => `| ${r.id} | \`${r.expected_clip}\` | \`${r.got}\` | ${r.ok ? '✅' : '❌'} | ${r.layer} | ${r.latency_ms} | ${r.tokens} |`));

writeFileSync(`${ROOT}eval_report.md`, L.join('\n') + '\n');
writeFileSync(`${ROOT}eval_results.json`, JSON.stringify(modes.map(({ rows, ...m }) => ({ ...m, rows })), null, 2));
for (const m of modes) console.log(`${m.name}: Top-1 %${m.top1.toFixed(1)} · fallback %${m.fallbackRate.toFixed(1)} · p95 ${m.p95Ms.toFixed(1)} ms · ort. ${usd(m.avgCost)}`);
if (fails.length) console.log('SPEC eşiği sağlanmadı: ' + fails.join('; '));
if (process.argv.includes('--check') && fails.length) process.exit(1);
