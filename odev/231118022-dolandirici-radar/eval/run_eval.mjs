// Tek komutluk eval kosucusu: tests/golden_eval.json'daki her soruyu router'dan
// RUNS kez gecirir, Top-1/kategori dogrulugunu, gecersiz clip_id oranini,
// gecikmeyi ve fallback oranini olcer; eval_report.md uretir.
//
// Kullanim:
//   node eval/run_eval.mjs              -> gercek router, RUNS=5, provider=gemini
//   node eval/run_eval.mjs --known-bad  -> SPEC "eval'in eval'i" saglik testi (rastgele secici, 1 kosu)
//   node eval/run_eval.mjs --runs=3     -> kosu sayisini degistir
import { readFileSync, writeFileSync } from "node:fs";
import { route } from "../src/router/index.js";
import { selectWithGemini } from "../src/router/providers/gemini.js";

const args = process.argv.slice(2);
const knownBad = args.includes("--known-bad");
const runsArg = args.find((a) => a.startsWith("--runs="));
const RUNS = knownBad ? 1 : runsArg ? Number(runsArg.split("=")[1]) : 5;

const root = new URL("..", import.meta.url);
const catalog = JSON.parse(readFileSync(new URL("catalog.json", root)));
const golden = JSON.parse(readFileSync(new URL("tests/golden_eval.json", root)));

// known-bad: butun karar surecini (Asama 1 dahil) bypass edip rastgele bir
// gercek klip doner. Amac router'i degil, altin setin ayirt ediciligini olcmek:
// Asama 1'i de atlamayan bir "sahte router" her zaman Top-1 >= %20 alirdi,
// cunku sorularin cogu zaten deterministik anahtar kelime eslesmesiyle cozuluyor.
function randomFullRouteDecide(catalog) {
  const real = catalog.clips.filter((c) => !c.is_fallback);
  return async () => {
    const pick = real[Math.floor(Math.random() * real.length)];
    return { clip_id: pick.clip_id, confidence: 0.5, reason: "rastgele (known-bad)", fallback: false, layer: "random", latency_ms: 0 };
  };
}

function clipCategory(clip_id, catalog) {
  const clip = catalog.clips.find((c) => c.clip_id === clip_id);
  return clip?.is_fallback ? "fallback" : clip_id;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function runOnce(decide) {
  const results = [];
  for (const item of golden) {
    const r = await decide(item.query);
    const exists = catalog.clips.some((c) => c.clip_id === r.clip_id);
    results.push({
      id: item.id,
      type: item.type,
      query: item.query,
      expected: item.expected_clip,
      got: r.clip_id,
      correct: r.clip_id === item.expected_clip,
      categoryCorrect: clipCategory(r.clip_id, catalog) === clipCategory(item.expected_clip, catalog),
      invalid: !exists,
      fallback: !!r.fallback,
      latency_ms: r.latency_ms ?? 0,
      layer: r.layer,
    });
  }
  return results;
}

async function main() {
  const decide = knownBad
    ? randomFullRouteDecide(catalog)
    : (query) => route(query, catalog, selectWithGemini);
  const allRuns = [];
  for (let i = 0; i < RUNS; i++) {
    allRuns.push(await runOnce(decide));
  }

  const n = golden.length;
  const perRunStats = allRuns.map((run) => ({
    top1: run.filter((r) => r.correct).length / n,
    category: run.filter((r) => r.categoryCorrect).length / n,
    invalid: run.filter((r) => r.invalid).length / n,
    fallback: run.filter((r) => r.fallback).length / n,
    latencies: run.map((r) => r.latency_ms).sort((a, b) => a - b),
  }));

  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const top1Avg = avg(perRunStats.map((s) => s.top1));
  const categoryAvg = avg(perRunStats.map((s) => s.category));
  const invalidAvg = avg(perRunStats.map((s) => s.invalid));
  const fallbackAvg = avg(perRunStats.map((s) => s.fallback));
  const allLatencies = perRunStats.flatMap((s) => s.latencies).sort((a, b) => a - b);
  const avgLatency = avg(allLatencies);
  const p95Latency = percentile(allLatencies, 95);

  const lastRun = allRuns[allRuns.length - 1];
  const mismatches = lastRun.filter((r) => !r.correct);

  if (knownBad) {
    const pass = top1Avg < 0.2;
    console.log(`[known-bad] Top-1: ${(top1Avg * 100).toFixed(1)}% (<20% bekleniyor) -> ${pass ? "PASS" : "FAIL"}`);
    process.exit(pass ? 0 : 1);
  }

  const report = `# Eval Raporu — \`231118022-dolandirici-radar\`

- **Tarih:** ${new Date().toISOString().slice(0, 10)}
- **Altın Test Seti:** ${n} soru (\`tests/golden_eval.json\`), ${RUNS} koşu ortalaması
- **Top-1 Doğruluk:** %${(top1Avg * 100).toFixed(1)} (${Math.round(top1Avg * n)} / ${n})
- **Kategori Doğruluğu:** %${(categoryAvg * 100).toFixed(1)} (${Math.round(categoryAvg * n)} / ${n})
- **Geçersiz \`clip_id\` Oranı:** %${(invalidAvg * 100).toFixed(1)}
- **Ortalama Gecikme:** ${avgLatency.toFixed(1)} ms · **p95 Gecikme:** ${p95Latency.toFixed(1)} ms
- **Fallback Oranı:** %${(fallbackAvg * 100).toFixed(1)} (${Math.round(fallbackAvg * n)} / ${n})

## Hata Analizi
${
  mismatches.length === 0
    ? "- Son koşuda hiçbir soru yanlış klibe düşmedi."
    : mismatches
        .map(
          (m) =>
            `- \`${m.id}\` [${m.type}] beklenen \`${m.expected}\`, dönen \`${m.got}\` (layer: ${m.layer}) — soru: "${m.query.slice(0, 80)}${m.query.length > 80 ? "…" : ""}"`,
        )
        .join("\n")
}

## Eval'in Eval'i (Known-Bad Sağlık Testi)
\`node eval/run_eval.mjs --known-bad\` ile ayrıca doğrulanmalıdır: rastgele \`clip_id\` seçen sahte bir router aynı sette Top-1 < %20 almalıdır; almazsa bu eval seti hiçbir şey ölçmüyor demektir.
`;

  writeFileSync(new URL("eval_report.md", root), report);
  console.log(report);
}

main();
