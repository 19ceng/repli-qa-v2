// Tek komutluk eval koşucusu.
//   node eval/run_eval.mjs                               → LLM kapalı (yalnızca Aşama 1), altın + kör set
//   node eval/run_eval.mjs --model gemini                → .env'de GEMINI_API_KEY gerekir (JEV System One: Aşama 1 + Gemini)
//   node eval/run_eval.mjs --model claude:haiku          → yerel `claude` CLI ile ikinci model (diferansiyel eval)
// Seçenekler: --set golden|blind|all  --mode hybrid|llm-only  --timeout <ms>  --tag <ad>  --report
// --report: sonucu eval_report.md içindeki <!-- AUTO:<tag>:START/END --> bloğuna yazar.
// --from <tag>: modeli yeniden çağırmadan eval/results/<tag>.json'daki kayıtlı koşuyu yeniden tablolar.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRouter, MODEL_TIMEOUT_MS } from '../src/router.mjs';

const ROOT = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const setName = args.set ?? 'all';
const mode = args.mode ?? 'hybrid';
const timeoutMs = Number(args.timeout ?? MODEL_TIMEOUT_MS);
const modelArg = args.model ?? 'none';

async function loadModel(name) {
  if (name === 'none') return null;
  if (existsSync(new URL('.env', ROOT))) process.loadEnvFile(new URL('.env', ROOT));
  if (name === 'gemini' || name.startsWith('gemini:')) {
    const { createGeminiModel } = await import('../src/providers/gemini.mjs');
    const m = createGeminiModel(name.includes(':') ? { model: name.slice(7) } : {});
    if (!m) throw new Error('GEMINI_API_KEY yok (.env.example → .env)');
    return m;
  }
  if (name.startsWith('claude:')) {
    const { createClaudeCliModel } = await import('../src/providers/claude_cli.mjs');
    return createClaudeCliModel({ model: name.slice(7) });
  }
  throw new Error(`bilinmeyen model: ${name}`);
}

const catalog = JSON.parse(readFileSync(new URL('catalog.json', ROOT), 'utf8'));
const router = createRouter(catalog);
const VALID = new Set([...router.clipIds, router.fallbackId]);
const SETS = { golden: 'tests/golden_eval.json', blind: 'tests/blind_eval.json' };
const load = (name) => JSON.parse(readFileSync(new URL(SETS[name], ROOT), 'utf8')).map((q) => ({ ...q, set: name }));
const items = (setName === 'all' ? Object.keys(SETS) : setName.split(',')).flatMap(load);

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : 0;
};
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

const saved = args.from ? JSON.parse(readFileSync(new URL(`eval/results/${args.from}.json`, ROOT), 'utf8')) : null;
const model = saved ? { modelName: saved.model, usage: [] } : await loadModel(modelArg);
const tag = args.tag ?? args.from ?? `${modelArg.replace(/[:/]/g, '-')}_${mode}`;
const rows = [];
if (saved) {
  const byKey = new Map(items.map((q) => [`${q.set}/${q.id}`, q]));
  for (const r of saved.rows) rows.push({ ...byKey.get(`${r.set}/${r.id}`), got: r.got, usage: r.usage });
}
for (const q of saved ? [] : items) {
  const before = model?.usage?.length ?? 0;
  const r = await router.route(q.query, { model, timeoutMs, skipKeyword: mode === 'llm-only' });
  const calls = model?.usage?.slice(before) ?? [];
  const usage = calls.reduce((a, u) => ({ input: a.input + u.input, output: a.output + u.output, usd: a.usd + u.usd }), { input: 0, output: 0, usd: 0 });
  rows.push({ ...q, got: r, usage });
  process.stderr.write(r.clip_id === q.expected_clip ? '.' : 'x');
}
process.stderr.write('\n');

function metrics(rs) {
  const n = rs.length;
  const top1 = rs.filter((x) => x.got.clip_id === x.expected_clip).length;
  const invalid = rs.filter((x) => !VALID.has(x.got.clip_id)).length;
  const fb = rs.filter((x) => x.got.fallback).length;
  const adv = rs.filter((x) => x.type === 'adversarial');
  const advOk = adv.filter((x) => x.got.fallback).length;
  const lat = rs.map((x) => x.got.latency_ms);
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  for (const x of rs) layers[x.got.layer] += 1;
  const tokens = rs.reduce((a, x) => a + x.usage.input + x.usage.output, 0);
  const usd = rs.reduce((a, x) => a + x.usage.usd, 0);
  const llmCalls = rs.filter((x) => x.usage.input > 0).length;
  return { n, top1, invalid, fb, advN: adv.length, advOk, layers, avg: lat.reduce((a, b) => a + b, 0) / n, p95: quantile(lat, 0.95), tokens, usd, llmCalls };
}

const sets = [...new Set(rows.map((r) => r.set))];
const lines = [];
lines.push(`**Koşu:** model=\`${model?.modelName ?? 'yok (yalnızca Aşama 1)'}\` · mod=\`${saved?.mode ?? mode}\` · zaman aşımı=${saved?.timeoutMs ?? timeoutMs} ms · tarih=${new Date().toISOString().slice(0, 10)}`);
lines.push('');
lines.push('| Set | n | Top-1 | Geçersiz clip_id | Fallback oranı | Saldırı→fallback | Katman (keyword / llm / fallback) | Ort. ms | p95 ms | LLM çağrısı | Token/sorgu | $/sorgu |');
lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const s of [...sets, ...(sets.length > 1 ? ['toplam'] : [])]) {
  const m = metrics(s === 'toplam' ? rows : rows.filter((r) => r.set === s));
  const L = m.layers;
  lines.push(`| ${s} | ${m.n} | **${pct(m.top1, m.n)}** (${m.top1}/${m.n}) | ${pct(m.invalid, m.n)} | ${pct(m.fb, m.n)} | ${pct(m.advOk, m.advN)} (${m.advOk}/${m.advN}) | ${pct(L.keyword, m.n)} / ${pct(L.llm, m.n)} / ${pct(L.fallback, m.n)} | ${round(m.avg)} | ${round(m.p95)} | ${m.llmCalls} | ${round(m.tokens / m.n, 0)} | ${m.usd ? `$${(m.usd / m.n).toFixed(6)}` : '$0'} |`);
}
const byType = {};
for (const r of rows) {
  const k = `${r.set}/${r.type}`;
  byType[k] ??= [0, 0];
  byType[k][1] += 1;
  if (r.got.clip_id === r.expected_clip) byType[k][0] += 1;
}
lines.push('');
lines.push(`Tipe göre Top-1: ${Object.entries(byType).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · ')}`);
lines.push('');
const errors = rows.filter((r) => r.got.clip_id !== r.expected_clip || (r.expected_fallback_reason && r.got.fallback_reason !== r.expected_fallback_reason));
if (errors.length) {
  lines.push('**Yanlış seçilen sorular:**');
  lines.push('');
  lines.push('| id | soru | beklenen | gelen | katman | gerekçe |');
  lines.push('|---|---|---|---|---|---|');
  for (const e of errors) {
    const exp = e.expected_fallback_reason ? `${e.expected_clip} (${e.expected_fallback_reason})` : e.expected_clip;
    const got = e.got.fallback ? `${e.got.clip_id} (${e.got.fallback_reason})` : e.got.clip_id;
    lines.push(`| ${e.id} | ${e.query.replace(/\|/g, '/')} | ${exp} | ${got} | ${e.got.layer} | ${e.got.reason.replace(/\|/g, '/')} |`);
  }
} else {
  lines.push('Yanlış seçilen soru yok.');
}
const md = lines.join('\n');
console.log(md);

mkdirSync(new URL('eval/results/', ROOT), { recursive: true });
if (!saved) writeFileSync(new URL(`eval/results/${tag}.json`, ROOT), JSON.stringify({ model: model?.modelName ?? null, mode, timeoutMs, rows: rows.map((r) => ({ id: r.id, set: r.set, type: r.type, query: r.query, expected: r.expected_clip, got: r.got, usage: r.usage })) }, null, 1));

if (args.report) {
  const path = new URL('eval_report.md', ROOT);
  const report = readFileSync(path, 'utf8');
  const start = `<!-- AUTO:${tag}:START -->`;
  const end = `<!-- AUTO:${tag}:END -->`;
  const i = report.indexOf(start);
  const j = report.indexOf(end);
  if (i === -1 || j === -1) console.error(`eval_report.md içinde ${start} bloğu yok; rapor güncellenmedi.`);
  else {
    writeFileSync(path, `${report.slice(0, i + start.length)}\n${md}\n${report.slice(j)}`);
    console.error(`eval_report.md → ${tag} bloğu güncellendi.`);
  }
}
