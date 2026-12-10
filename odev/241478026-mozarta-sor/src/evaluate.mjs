import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { clips, fallbackClipId } from './catalog.js';
import { routeQuestion, validateRoute } from './router.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(await readFile(resolve(root, 'tests/golden_eval.json'), 'utf8'));
const clipIds = new Set(clips.map(clip => clip.clip_id));
const latencies = [];
const byLayer = new Map();
const byType = new Map();
const wrong = [];
let correct = 0;
let invalid = 0;
let fallback = 0;
let adversarialTotal = 0;
let adversarialFallback = 0;
let promptTokens = 0;
let completionTokens = 0;
let totalCost = 0;
let costIsMeasured = true;
const rows = [];

for (const item of dataset.cases) {
  const start = performance.now();
  const route = await routeQuestion(item.question, { random: () => 0 });
  const wallLatency = performance.now() - start;
  const latency = Number.isFinite(route.latency_ms) ? route.latency_ms : wallLatency;
  latencies.push(latency);
  const passed = route.clip_id === item.expected_clip_id;
  if (passed) correct++;
  else wrong.push(`| ${item.id} | ${item.type} | ${escapeCell(item.question)} | ${item.expected_clip_id} | ${route.clip_id} |`);
  if (!clipIds.has(route.clip_id) || !validateRoute(route)) invalid++;
  if (route.fallback) fallback++;
  if (item.type === 'adversarial') {
    adversarialTotal++;
    if (route.fallback) adversarialFallback++;
  }
  byLayer.set(route.layer, (byLayer.get(route.layer) || 0) + 1);
  const typeStats = byType.get(item.type) || { correct: 0, total: 0 };
  typeStats.total++;
  if (passed) typeStats.correct++;
  byType.set(item.type, typeStats);
  const usage = route.usage || {};
  const p = Number.isFinite(usage.prompt_tokens) ? usage.prompt_tokens : 0;
  const c = Number.isFinite(usage.completion_tokens) ? usage.completion_tokens : 0;
  promptTokens += p;
  completionTokens += c;
  if (usage.cost_usd === null || !Number.isFinite(usage.cost_usd)) costIsMeasured = false;
  else totalCost += usage.cost_usd;
  rows.push(`| ${item.id} | ${route.layer} | ${latency.toFixed(2)} | ${route.clip_id} | ${p + c} | ${usage.cost_usd === null || !Number.isFinite(usage.cost_usd) ? 'ölçülmedi' : `$${usage.cost_usd.toFixed(6)}`} |`);
}

function escapeCell(value) { return String(value || '(boş)').replaceAll('|', '\\|').replaceAll('\n', ' '); }
function percent(n, d) { return d ? (100 * n / d).toFixed(1) : '0.0'; }
const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] || 0;
const average = latencies.reduce((sum, value) => sum + value, 0) / Math.max(1, latencies.length);
const typeRows = [...byType].map(([type, stats]) => `| ${type} | ${stats.correct}/${stats.total} | %${percent(stats.correct, stats.total)} |`).join('\n');
const layerRows = [...byLayer].map(([layer, count]) => `| ${layer} | ${count} | %${percent(count, dataset.cases.length)} |`).join('\n');
const report = `# Mozart'a Sor v2 — Eval Raporu

## Ölçülen sonuçlar

- Altın senaryo sayısı: **${dataset.cases.length}**.
- Top-1 clip doğruluğu: **${correct}/${dataset.cases.length} (%${percent(correct, dataset.cases.length)})**.
- Geçersiz katalog kimliği veya sözleşme oranı: **${invalid}/${dataset.cases.length} (%${percent(invalid, dataset.cases.length)})**.
- Fallback oranı (tüm sorgular): **${fallback}/${dataset.cases.length} (%${percent(fallback, dataset.cases.length)})**.
- Saldırı/kapsam dışı fallback: **${adversarialFallback}/${adversarialTotal} (%${percent(adversarialFallback, adversarialTotal)})**.
- Katman dağılımı ve sorgu gecikmeleri aşağıdaki tablolarda gösterilmiştir.
- Ortalama deterministik karar gecikmesi: **${average.toFixed(2)} ms**; p95: **${p95.toFixed(2)} ms**.
- Toplam token: **${promptTokens} prompt + ${completionTokens} completion**. Bu evalde model çağrısı yapılandırılmadığından tüm sorgular deterministik katmanda çalışır.
- Toplam sağlayıcı maliyeti: **${costIsMeasured ? `$${totalCost.toFixed(6)}` : 'ölçülmedi'}**. Bu eval anahtarsız yerel modda çalıştığı için OpenRouter maliyeti oluşmadı.

## Senaryo grupları

| Grup | Doğru | Top-1 |
|---|---:|---:|
${typeRows}

## Router katmanları

| Katman | Sorgu | Oran |
|---|---:|---:|
${layerRows}

## Sorgu başına gecikme, seçim ve maliyet

| ID | Katman | ms | Seçilen clip_id | Token | Maliyet |
|---|---|---:|---|---:|---:|
${rows.join('\n')}

## Yanlış seçimler

${wrong.length ? `| ID | Tür | Soru | Beklenen | Seçilen |\n|---|---|---|---|---|\n${wrong.join('\n')}` : 'Bu altın sette yanlış clip seçimi görülmedi. Bu ölçüm yalnızca bu 25 sabit senaryo için geçerlidir.'}

## Sınırlar

Bu rapor npm run eval ile anahtarsız deterministik modda ölçüldü. LLM gecikmesi, token kullanımı, maliyeti ve doğruluğu hakkında çıkarım içermez. Model kullanımı etkinleştirildiğinde gerçek sağlayıcı yanıtıyla ayrı bir ölçüm alınmalıdır.
`;

await writeFile(resolve(root, 'eval_report.md'), report, 'utf8');
console.log(`Top-1 ${correct}/${dataset.cases.length} (%${percent(correct, dataset.cases.length)}), invalid ${invalid}, fallback ${fallback}, avg ${average.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms`);
if (correct / dataset.cases.length < 0.8 || invalid !== 0 || adversarialFallback !== adversarialTotal || !clips.some(clip => clip.clip_id === fallbackClipId)) process.exitCode = 1;
