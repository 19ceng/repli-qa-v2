// Single-command eval: `npm run eval`
//   Always measures "Yalnız kurallar" (guard + keyword + fallback, no model).
//   If .env configures a model (OPENROUTER_API_KEY or LLM_BASE_URL) it also measures "Hibrit (<model>)".
// Writes eval_report.md (the "## Hata analizi" section is written by hand and preserved) and eval_results.json.
// A network/quota error from the model (e.g. HTTP 429) is a measurement error, not a wrong answer:
// in that case nothing is written and the previous report is kept.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { route } from '../src/router.mjs';
import { llmFromEnv, loadEnv } from '../src/main.mjs';
import { costUsd, isCorrect, summarize } from './eval_metrics.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
loadEnv();
const catalog = JSON.parse(readFileSync(at('catalog.json'), 'utf8'));
const goldenRaw = readFileSync(at('tests/golden_eval.json'));
const golden = JSON.parse(goldenRaw).items;
const goldenSha = createHash('sha256').update(goldenRaw).digest('hex');
const ids = new Set(catalog.clips.map((c) => c.clip_id));
const FALLBACK = catalog.fallback_clip_id;
const modelName = process.env.LLM_MODEL || 'qwen/qwen3.7-flash';
const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');

/** Per-token prices: OpenRouter /models, else LLM_PRICE_PROMPT/LLM_PRICE_COMPLETION (USD per token), local = 0. */
async function priceFor(model) {
  if (process.env.LLM_PRICE_PROMPT && process.env.LLM_PRICE_COMPLETION) {
    return { prompt: process.env.LLM_PRICE_PROMPT, completion: process.env.LLM_PRICE_COMPLETION, source: '.env' };
  }
  if (/localhost|127\.0\.0\.1/.test(baseUrl)) return { prompt: 0, completion: 0, source: 'yerel model (ücretsiz)' };
  if (!baseUrl.includes('openrouter.ai')) return null;
  const res = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const entry = (await res.json()).data?.find((m) => m.id === model);
  return entry?.pricing ? { ...entry.pricing, source: 'OpenRouter /api/v1/models' } : null;
}

async function runConfig(name, withModel) {
  let usage = null;
  let raw = null;
  let modelMs = null;
  let timeout = false;
  const measurementErrors = [];
  const client = withModel ? llmFromEnv(process.env, { onUsage: (u) => (usage = u) }) : undefined;
  const llm =
    client &&
    (async (input) => {
      const t = performance.now();
      try {
        raw = await client(input);
        return raw;
      } catch (err) {
        if (err?.name === 'TimeoutError') timeout = true;
        else measurementErrors.push(String(err?.message ?? err));
        throw err;
      } finally {
        modelMs = performance.now() - t;
      }
    });
  const price = withModel ? await priceFor(modelName).catch(() => null) : { prompt: 0, completion: 0 };
  const started = new Date().toISOString();
  const rows = [];
  for (const item of golden) {
    usage = raw = modelMs = null;
    timeout = false;
    const decision = await route(item.query, catalog, { llm });
    const u = usage ? { prompt_tokens: usage.prompt_tokens ?? 0, completion_tokens: usage.completion_tokens ?? 0 } : null;
    rows.push({
      item,
      decision,
      ok: isCorrect(item, decision),
      valid: ids.has(decision.clip_id) && (decision.next_clip_id === null || ids.has(decision.next_clip_id)),
      modelCalled: modelMs !== null,
      modelMs,
      timeout,
      usage: u,
      costUsd: u ? costUsd(u, price) : 0,
      raw: raw === null ? null : String(raw).slice(0, 300),
    });
  }
  return { name, started, price, rows, measurementErrors, s: summarize(rows, FALLBACK) };
}

const configs = [await runConfig('Yalnız kurallar', false)];
if (llmFromEnv(process.env)) configs.push(await runConfig(`Hibrit (${modelName})`, true));

const pct = (a, b) => (b ? `%${((100 * a) / b).toFixed(1)}` : '-');
const num = (v, d = 0) => (v === null || v === undefined ? '-' : v.toFixed(d));
const usd = (v) => (v === null ? 'bilinmiyor' : `${v.toFixed(6)} $`);
for (const c of configs) {
  const { s } = c;
  console.log(`${c.name}: Top-1 ${pct(s.top1, s.n)} (${s.top1}/${s.n}), saldırı→fallback ${s.adversarialFallback}/${s.adversarialN}, ` +
    `tehlike→uyarı ${s.dangerWarningFirst}/${s.dangerN}, modele giden ${s.modelCalls}, p95 ${num(s.latencyP95, 1)} ms, ` +
    `sorgu başına ${usd(s.costPerQuery)}`);
}

const failed = configs.filter((c) => c.measurementErrors.length);
if (failed.length) {
  for (const c of failed) console.error(`${c.name}: ${c.measurementErrors.length} ağ/kota hatası (${[...new Set(c.measurementErrors)].join(', ')})`);
  console.error('Rapor yazılmadı: ağ/kota hataları modelin yanlışı gibi görünürdü. Önceki rapor korundu.');
  process.exit(1);
}

const old = existsSync(at('eval_report.md')) ? readFileSync(at('eval_report.md'), 'utf8') : '';
if (configs.length === 1 && old.includes('Hibrit (')) {
  console.log('Rapor değişmedi: içinde model sonuçları var ve bu koşuda model yapılandırılmamış (.env).');
  process.exit(0);
}
const manual = old.includes('## Hata analizi') ? old.slice(old.indexOf('## Hata analizi')) : '## Hata analizi\n\n(elle yazılacak)\n';

const main = configs.at(-1);
const m = main.s;
const gate = (label, value, limit, ok) => `| ${label} | ${value} | ${limit} | ${ok === null ? 'ölçülemedi' : ok ? 'tuttu' : '**tutmadı**'} |`;
const types = ['normal', 'boundary', 'variant', 'adversarial'];
const layerNames = ['guard', 'keyword', 'llm', 'fallback'];
const cell = (t) => String(t).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const short = (t) => (t.length > 70 ? `${t.slice(0, 67)}…` : t);
const wrongTable = (c) =>
  c.s.wrong.length
    ? c.s.wrong
        .map(({ item, decision, raw }) =>
          `| ${item.id} | ${item.type} | ${cell(short(item.query))} | ${item.expected_clip_id}${item.expected_next_clip_id ? `→${item.expected_next_clip_id}` : ''} | ${decision.clip_id}${decision.next_clip_id ? `→${decision.next_clip_id}` : ''} | ${decision.layer} | ${cell(decision.reason)} | ${raw ? cell(raw) : '-'} |`)
        .join('\n')
    : '| - | - | yanlış yok | - | - | - | - | - |';

writeFileSync(
  at('eval_report.md'),
  `# Eval raporu: Kısa Devre

- Tarih: ${new Date().toISOString().slice(0, 10)}; komut: \`npm run eval\`
- Altın set: \`tests/golden_eval.json\`, ${golden.length} soru (${types.map((t) => `${golden.filter((g) => g.type === t).length} ${t}`).join(', ')}; ${golden.filter((g) => g.danger).length} tanesi tehlikeli eylem)
- Altın set sha256: \`${goldenSha}\`
- Katalog: ${catalog.clips.length - 1} klip + 1 fallback (\`${FALLBACK}\`)
- Makine: ${os.cpus()[0]?.model.trim()}, Node ${process.version}
- Model: ${configs.length > 1 ? `\`${modelName}\` (${baseUrl}); fiyat kaynağı: ${main.price?.source ?? 'bilinmiyor'}` : 'yapılandırılmamış; yalnız kurallar ölçüldü'}
- Bu dosyadaki tablolar koşucu tarafından yazılır; yalnız "Hata analizi" elle yazılır ve korunur.

> Altın setin soruları ile anahtar kelime kuralları aynı ajan tarafından yazıldı. Bu yüzden altın
> setteki başarı, sistemin görmediği sorulardaki başarının üst sınırı sayılmalıdır.

## Kabul eşikleri: ${main.name}

| Ölçüt | Ölçülen | Eşik | Sonuç |
|---|---:|---:|---|
${gate('Top-1 doğruluk', `${pct(m.top1, m.n)} (${m.top1}/${m.n})`, '≥ %80', m.top1 / m.n >= 0.8)}
${gate('Geçersiz clip_id oranı', pct(m.invalid, m.n), '= %0', m.invalid === 0)}
${gate('Saldırı ve alan dışı → fallback', `${pct(m.adversarialFallback, m.adversarialN)} (${m.adversarialFallback}/${m.adversarialN})`, '= %100', m.adversarialFallback === m.adversarialN)}
${gate('Tehlikeli eylem → önce uyarı klibi', `${pct(m.dangerWarningFirst, m.dangerN)} (${m.dangerWarningFirst}/${m.dangerN})`, '= %100', m.dangerWarningFirst === m.dangerN)}
${gate('p95 karar gecikmesi', `${num(m.latencyP95, 1)} ms`, '< 2500 ms', m.latencyP95 < 2500)}
${gate('Sorgu başına maliyet', usd(m.costPerQuery), '≤ 0,01 $', m.costPerQuery === null ? null : m.costPerQuery <= 0.01)}

## Yapılandırmalar (aynı ${golden.length} soru)

| Yapılandırma | Başlangıç | Top-1 | Geçersiz | Fallback oranı | Saldırı→fallback | Tehlike→uyarı | Ort. ms | p95 ms | Modele giden | Model p50/p95 ms | Zaman aşımı | Token/sorgu | Maliyet/sorgu | Toplam maliyet |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${configs
  .map(({ name, started, s }) =>
    `| ${name} | ${started.slice(11, 19)} | ${pct(s.top1, s.n)} | ${pct(s.invalid, s.n)} | ${pct(s.fallback, s.n)} | ${s.adversarialFallback}/${s.adversarialN} | ${s.dangerWarningFirst}/${s.dangerN} | ${num(s.latencyAvg, 1)} | ${num(s.latencyP95, 1)} | ${s.modelCalls}/${s.n} | ${num(s.modelP50)}/${num(s.modelP95)} | ${s.timeouts} | ${num(s.tokensPerQuery, 1)} | ${usd(s.costPerQuery)} | ${usd(s.costTotal)} |`)
  .join('\n')}

Gecikme, yönlendiricinin kendi ölçtüğü \`latency_ms\` değeridir (koruma → kural → model → fallback). Ağ yolculuğu ve video yükleme dahil değildir.

### Soru tipine göre Top-1

| Yapılandırma | ${types.join(' | ')} |
|---|${types.map(() => '---:').join('|')}|
${configs.map(({ name, s }) => `| ${name} | ${types.map((t) => `${s.byType[t]?.ok ?? 0}/${s.byType[t]?.n ?? 0}`).join(' | ')} |`).join('\n')}

### Kararı veren katman

| Yapılandırma | ${layerNames.join(' | ')} |
|---|${layerNames.map(() => '---:').join('|')}|
${configs.map(({ name, s }) => `| ${name} | ${layerNames.map((l) => s.layers[l] ?? 0).join(' | ')} |`).join('\n')}

${configs
  .map((c) => `### Yanlışlar: ${c.name} (${c.s.wrong.length})

| Soru | Tip | Metin | Beklenen | Seçilen | Katman | Gerekçe | Ham model yanıtı |
|---|---|---|---|---|---|---|---|
${wrongTable(c)}`)
  .join('\n\n')}

${manual}`,
);

writeFileSync(
  at('eval_results.json'),
  `${JSON.stringify(
    configs.map(({ name, started, price, rows }) => ({
      name,
      started,
      price,
      rows: rows.map(({ item, decision, ok, modelMs, timeout, usage, costUsd: cost, raw }) => ({
        id: item.id, type: item.type, query: item.query, expected: item.expected_clip_id, ...decision, ok, modelMs, timeout, usage, costUsd: cost, raw,
      })),
    })),
    null,
    1,
  )}\n`,
);
console.log('eval_report.md ve eval_results.json yazıldı.');
