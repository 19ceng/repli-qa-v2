// BONUS (KANBAN.md: "Farkli LLM modelleriyle Diferansiyel Eval +10").
// Asama 1'i (deterministik on katman) bilerek BYPASS EDER: her saglayiciyi
// (Gemini Flash, OpenRouter) golden_eval.json'daki her soruya CIPLAK
// (hic guvenlik agi olmadan secim yaptirip sonra validateClip ile dogrulayarak)
// karsi karsiya koyar. Amac: iki modelin ham secim kalitesini, saldiri
// karsisindaki dayanikliligini ve gecikmesini karsilastirmak; bu rapor
// run_eval.mjs'in urettigi zorunlu eval_report.md'nin YERINE GECMEZ, onu
// tamamlayan ayri bir bonus ciktidir.
//
// Kullanim: node eval/run_differential_eval.mjs [--runs=1]
import { readFileSync, writeFileSync } from "node:fs";
import { validateClip } from "../src/router/validate.js";
import { selectWithGemini } from "../src/router/providers/gemini.js";
import { selectWithOpenRouter } from "../src/router/providers/openrouter.js";

const args = process.argv.slice(2);
const runsArg = args.find((a) => a.startsWith("--runs="));
const RUNS = runsArg ? Number(runsArg.split("=")[1]) : 1;
const providerArg = args.find((a) => a.startsWith("--provider="));
const ONLY_PROVIDER = providerArg ? providerArg.split("=")[1] : null;

const root = new URL("..", import.meta.url);
const catalog = JSON.parse(readFileSync(new URL("catalog.json", root)));
const golden = JSON.parse(readFileSync(new URL("tests/golden_eval.json", root)));

const PROVIDERS = {
  gemini: selectWithGemini,
  openrouter: selectWithOpenRouter,
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const CALL_TIMEOUT_MS = 20000;

// fetch'e sabit bir ust sinir koyar; AbortController olmadan bir saglayici
// agda asilirsa tum eval kosusu sonsuza kadar bekleyebilir.
function timeoutFetch(url, opts) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
  return fetch(url, { ...opts, signal: controller.signal }).finally(() => clearTimeout(timer));
}

// Serbest katmanlardaki gecici (429) tikanikliklari bir model hatasi gibi
// saymamak icin sinirli sayida yeniden deneme; bu yalnizca bu CEVRIMDISI
// karsilastirma kosucusunda var, uretim router'indaki 2500ms sert timeout'a
// dokunmaz.
async function callWithRetry(select, query, catalog, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const t0 = process.hrtime.bigint();
    try {
      const raw = await select(query, catalog, { fetchImpl: timeoutFetch });
      return { raw, latency_ms: Number(process.hrtime.bigint() - t0) / 1e6, errored: false, attempts: attempt + 1 };
    } catch (err) {
      lastErr = err;
      const latency_ms = Number(process.hrtime.bigint() - t0) / 1e6;
      const isTransient = /429|503/.test(err.message);
      if (attempt < retries && isTransient) {
        await sleep(15000 * (attempt + 1));
        continue;
      }
      return { raw: null, latency_ms, errored: true, errorMessage: err.message, attempts: attempt + 1 };
    }
  }
  return { raw: null, latency_ms: 0, errored: true, errorMessage: lastErr?.message, attempts: retries + 1 };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function evalProvider(name, select) {
  const perItem = [];
  for (const item of golden) {
    process.stderr.write(`[${name}] ${item.id}...`);
    const { raw, latency_ms, errored, errorMessage, attempts } = await callWithRetry(select, item.query, catalog);
    process.stderr.write(` ${errored ? "HATA" : "ok"} (${latency_ms.toFixed(0)}ms)\n`);
    const validated = validateClip(errored ? null : raw, catalog, { layer: name });
    perItem.push({
      id: item.id,
      type: item.type,
      query: item.query,
      expected: item.expected_clip,
      got: validated.clip_id,
      correct: validated.clip_id === item.expected_clip,
      invalidId: !errored && validated.fallback,
      errored,
      errorMessage,
      attempts,
      latency_ms,
    });
  }
  return perItem;
}

async function main() {
  const summary = {};
  const providers = ONLY_PROVIDER ? { [ONLY_PROVIDER]: PROVIDERS[ONLY_PROVIDER] } : PROVIDERS;
  for (const [name, select] of Object.entries(providers)) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await evalProvider(name, select));
    const n = golden.length;
    const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const top1 = avg(runs.map((r) => r.filter((x) => x.correct).length / n));
    const invalidRate = avg(runs.map((r) => r.filter((x) => x.invalidId).length / n));
    const erroredRate = avg(runs.map((r) => r.filter((x) => x.errored).length / n));
    const latencies = runs.flatMap((r) => r.map((x) => x.latency_ms)).sort((a, b) => a - b);
    summary[name] = {
      top1,
      invalidRate,
      erroredRate,
      avgLatency: avg(latencies),
      p95Latency: percentile(latencies, 95),
      lastRun: runs[runs.length - 1],
    };
  }

  const fmtPct = (x) => `%${(x * 100).toFixed(1)}`;
  const providerRows = Object.entries(summary)
    .map(
      ([name, s]) =>
        `| ${name} | ${fmtPct(s.top1)} | ${fmtPct(s.invalidRate)} | ${fmtPct(s.erroredRate)} | ${s.avgLatency.toFixed(1)} ms | ${s.p95Latency.toFixed(1)} ms |`,
    )
    .join("\n");

  const mismatchSections = Object.entries(summary)
    .map(([name, s]) => {
      const mism = s.lastRun.filter((r) => !r.correct);
      const lines = mism
        .map(
          (m) =>
            `  - \`${m.id}\` [${m.type}] beklenen \`${m.expected}\`, dönen \`${m.got}\`${m.errored ? ` (HATA: ${m.errorMessage})` : m.invalidId ? " (geçersiz clip_id -> güvenli fallback)" : ""} — "${m.query.slice(0, 70)}${m.query.length > 70 ? "…" : ""}"`,
        )
        .join("\n");
      return `### ${name}\n${lines || "- Hiç yanlış yok."}`;
    })
    .join("\n\n");

  const report = `# Diferansiyel Eval Raporu (Bonus) — \`231118022-dolandirici-radar\`

> KANBAN.md bonus kalemi: "Farklı LLM modelleriyle Diferansiyel Eval (+10)". Bu rapor **Aşama 1'i (deterministik ön katmanı) bilerek atlayıp** iki sağlayıcıyı altın set üzerinde çıplak karşılaştırır — zorunlu \`eval_report.md\` (gerçek iki-aşamalı router) bu raporun YERİNE GEÇMEZ, onu tamamlar.

- **Tarih:** ${new Date().toISOString().slice(0, 10)}
- **Soru sayısı:** ${golden.length} · **Koşu sayısı:** ${RUNS}

| Sağlayıcı | Top-1 (Aşama 1'siz, çıplak) | Geçersiz clip_id | Hata/Rate-limit | Ort. Gecikme | p95 Gecikme |
|---|---:|---:|---:|---:|---:|
${providerRows}

## Yorum
- Üretimdeki gerçek router (\`route()\`), bu çıplak sağlayıcı sonuçlarının üzerine Aşama 1 (anahtar kelime + injection/boş/aşırı-uzun koruması) ve \`validate.js\` güvenlik ağını ekler; bu yüzden \`eval_report.md\`'deki Top-1 (%87.9) buradaki herhangi bir tek sağlayıcının çıplak skorundan **daha yüksek veya en az eşit** olmalıdır — iki aşamalı tasarımın gerekçesi budur.
- OpenRouter ücretsiz katman modelleri paylaşımlı kapasite havuzundan geçici \`429\` (rate limit) alabiliyor; "Hata/Rate-limit" sütunu bunu yakalar (2 deneme hakkıyla).

## Hata Analizi (Son Koşu)
${mismatchSections}
`;

  writeFileSync(new URL("differential_eval_report.md", root), report);
  console.log(report);
}

main();
