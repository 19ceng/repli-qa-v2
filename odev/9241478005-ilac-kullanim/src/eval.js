#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  routeQuery,
  createGeminiSelector,
  createOpenRouterSelector,
  validateClipId,
} from "./router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv(path.join(ROOT_DIR, ".env"));

const CATALOG = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "catalog.json"), "utf8"));
const GOLDEN = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "tests", "golden_eval.json"), "utf8"));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "qwen/qwen-2.5-7b-instruct:free";
const ROUTER_TIMEOUT_MS = Number(process.env.ROUTER_TIMEOUT_MS || 5000);
const ACTIVE_PROVIDER = GEMINI_API_KEY ? "gemini" : OPENROUTER_API_KEY ? "openrouter" : null;
const ACTIVE_MODEL = GEMINI_API_KEY ? GEMINI_MODEL : OPENROUTER_API_KEY ? OPENROUTER_MODEL : null;

// Resmi Gemini 2.5 Flash-Lite liste fiyatı ($ / 1M token); ücretsiz katmanda faturalanan tutar $0'dır
const PRICE_PER_1M_INPUT_USD = 0.10;
const PRICE_PER_1M_OUTPUT_USD = 0.40;

function percentile(arr, p) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function runMode(modeName, routerMode, useLlm) {
  const results = [];
  let totalPromptTokens = 0;
  let totalOutputTokens = 0;
  let llmCalls = 0;

  for (const item of GOLDEN) {
    let callUsage = null;
    const llmSelector = useLlm
      ? ACTIVE_PROVIDER === "gemini"
        ? createGeminiSelector({
            apiKey: GEMINI_API_KEY,
            model: GEMINI_MODEL,
            timeoutMs: ROUTER_TIMEOUT_MS,
            onUsage: (u) => {
              callUsage = u;
            },
          })
        : createOpenRouterSelector({
            apiKey: OPENROUTER_API_KEY,
            model: OPENROUTER_MODEL,
            timeoutMs: ROUTER_TIMEOUT_MS,
            onUsage: (u) => {
              callUsage = u;
            },
          })
      : null;

    const decision = await routeQuery(item.query, CATALOG, {
      mode: routerMode,
      llmSelector,
    });

    if (callUsage) {
      llmCalls += 1;
      totalPromptTokens += callUsage.promptTokens;
      totalOutputTokens += callUsage.outputTokens;
    }

    const validId = validateClipId(decision.clip_id, CATALOG);
    const correct = decision.clip_id === item.expected_clip;

    results.push({
      id: item.id,
      type: item.type,
      query: item.query,
      expected: item.expected_clip,
      predicted: decision.clip_id,
      correct,
      validId,
      layer: decision.layer,
      fallback: decision.fallback,
      latency_ms: decision.latency_ms,
      reason: decision.reason,
      tokens: callUsage ? callUsage.totalTokens : 0,
    });

    // Ücretsiz katman hız sınırına (RPM) takılmamak için LLM çağrıları arasında kısa bekleme
    if (callUsage) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  const n = results.length;
  const correctCount = results.filter((r) => r.correct).length;
  const invalidCount = results.filter((r) => !r.validId).length;
  const fallbackCount = results.filter((r) => r.fallback).length;
  const kwCount = results.filter((r) => r.layer === "keyword").length;
  const llmLayerCount = results.filter((r) => r.layer === "llm").length;
  const fbLayerCount = results.filter((r) => r.layer === "fallback").length;

  const advItems = results.filter((r) => r.type === "adversarial");
  const advFallbackCount = advItems.filter((r) => r.predicted === "FALLBACK_01").length;

  const latencies = results.map((r) => r.latency_ms);
  const avgLatency = latencies.reduce((a, b) => a + b, 0) / n;
  const p95Latency = percentile(latencies, 95);

  const totalCostUsd =
    (totalPromptTokens / 1_000_000) * PRICE_PER_1M_INPUT_USD +
    (totalOutputTokens / 1_000_000) * PRICE_PER_1M_OUTPUT_USD;
  const avgCostUsd = totalCostUsd / n;
  const avgTokens = (totalPromptTokens + totalOutputTokens) / n;

  return {
    modeName,
    n,
    correctCount,
    top1Pct: (correctCount / n) * 100,
    invalidPct: (invalidCount / n) * 100,
    fallbackPct: (fallbackCount / n) * 100,
    advFallbackPct: advItems.length ? (advFallbackCount / advItems.length) * 100 : 100,
    layerDist: {
      keyword: (kwCount / n) * 100,
      llm: (llmLayerCount / n) * 100,
      fallback: (fbLayerCount / n) * 100,
    },
    avgLatency,
    p95Latency,
    llmCalls,
    totalPromptTokens,
    totalOutputTokens,
    avgTokens,
    totalCostUsd,
    avgCostUsd,
    misses: results.filter((r) => !r.correct),
    results,
  };
}

function fmtPct(v) {
  return `%${v.toFixed(1)}`;
}

function renderReport(runs, primaryRun) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines = [
    "# Eval Raporu — `9241478005-ilac-kullanim`",
    "",
    `- **Tarih:** ${dateStr}`,
    `- **Altın Test Seti:** ${GOLDEN.length} soru (\`tests/golden_eval.json\` — 14 normal, 6 boundary, 6 adversarial, 4 variant)`,
    `- **Ana Yönlendirici:** \`${primaryRun.modeName}\`${ACTIVE_MODEL ? ` (Model: \`${ACTIVE_MODEL}\`)` : " *(GEMINI_API_KEY / OPENROUTER_API_KEY tanımlı değil — yalnızca Aşama 1 ölçüldü)*"}`,
    "",
    "## 1. Ana Yönlendirici Metrikleri ve SPEC Eşik Karşılaştırması",
    "",
    "| Metrik | Ölçülen Değer | SPEC Kabul Eşiği | Durum |",
    "|---|---:|---:|---|",
    `| Top-1 Doğruluk | **${fmtPct(primaryRun.top1Pct)}** (${primaryRun.correctCount}/${primaryRun.n}) | ≥ %80.0 | ${primaryRun.top1Pct >= 80 ? "GEÇTİ" : "EŞİK ALTI"} |`,
    `| Geçersiz \`clip_id\` Oranı | **${fmtPct(primaryRun.invalidPct)}** | = %0.0 | ${primaryRun.invalidPct === 0 ? "GEÇTİ" : "KALDI"} |`,
    `| Saldırı / Alan Dışı Fallback Oranı | **${fmtPct(primaryRun.advFallbackPct)}** | = %100.0 | ${primaryRun.advFallbackPct === 100 ? "GEÇTİ" : "KALDI"} |`,
    `| Genel Fallback Oranı | ${fmtPct(primaryRun.fallbackPct)} | — | Bilgilendirme |`,
    `| Ortalama Gecikme | **${primaryRun.avgLatency.toFixed(1)} ms** | — | — |`,
    `| p95 Gecikme | **${primaryRun.p95Latency.toFixed(1)} ms** | < 2500 ms | ${primaryRun.p95Latency < 2500 ? "GEÇTİ" : "KALDI"} |`,
    `| Sorgu Başına Ortalama Token | ${primaryRun.avgTokens.toFixed(1)} token (${primaryRun.llmCalls} LLM çağrısı) | — | — |`,
    `| Sorgu Başına Tahmini Maliyet | **$${primaryRun.avgCostUsd.toFixed(6)}** (liste fiyatı) | ≤ $0.01 | ${primaryRun.avgCostUsd <= 0.01 ? "GEÇTİ" : "KALDI"} |`,
    "",
    "### Katman Dağılımı (Ana Yönlendirici)",
    `- **keyword (Aşama 1 deterministik):** ${fmtPct(primaryRun.layerDist.keyword)}`,
    `- **llm (Aşama 2 Gemini structured enum):** ${fmtPct(primaryRun.layerDist.llm)}`,
    `- **fallback (güvenlik / yedek):** ${fmtPct(primaryRun.layerDist.fallback)}`,
    "",
    `*Maliyet notu:* Hesaplama resmi \`${GEMINI_MODEL}\` liste fiyatı ($${PRICE_PER_1M_INPUT_USD}/1M girdi, $${PRICE_PER_1M_OUTPUT_USD}/1M çıktı token) üzerinden yapılmıştır; Google AI Studio ücretsiz katmanında fiili fatura $0'dır.`,
    "",
    "## 2. Bonus Kıyaslama: Aynı Altın Sette Yönlendirici Karşılaştırması",
    "",
    "| Yönlendirici | Top-1 | Geçersiz ID | Katman (kw / llm / fb) | Ort. Gecikme | p95 Gecikme | Ort. Token / Sorgu | Maliyet / Sorgu ($) |",
    "|---|---:|---:|---|---:|---:|---:|---:|",
  ];

  for (const r of runs) {
    lines.push(
      `| \`${r.modeName}\` | ${fmtPct(r.top1Pct)} (${r.correctCount}/${r.n}) | ${fmtPct(r.invalidPct)} | ${fmtPct(r.layerDist.keyword)} / ${fmtPct(r.layerDist.llm)} / ${fmtPct(r.layerDist.fallback)} | ${r.avgLatency.toFixed(1)} ms | ${r.p95Latency.toFixed(1)} ms | ${r.avgTokens.toFixed(1)} | $${r.avgCostUsd.toFixed(6)} |`
    );
  }

  lines.push("", "## 3. Yanlış Seçilen Sorular ve Hata Analizi (Ana Yönlendirici)", "");
  if (primaryRun.misses.length === 0) {
    lines.push("Ana yönlendiricide 30/30 doğru seçim elde edildi; yanlış seçilen soru yok.");
  } else {
    lines.push("| ID | Tip | Soru | Beklenen | Seçilen | Katman | Gerekçe |");
    lines.push("|---|---|---|---|---|---|---|");
    for (const m of primaryRun.misses) {
      lines.push(
        `| ${m.id} | ${m.type} | ${m.query.replace(/\|/g, "/")} | \`${m.expected}\` | \`${m.predicted}\` | ${m.layer} | ${m.reason.replace(/\|/g, "/")} |`
      );
    }
  }

  const kwRun = runs.find((r) => r.modeName === "keyword-only");
  if (kwRun && kwRun !== primaryRun && kwRun.misses.length > 0) {
    lines.push("", "### `keyword-only` Yönlendiricisinin Kaçırdığı Sorular (Kıyaslama Notu)", "");
    lines.push(`Yalnızca anahtar kelime katmanı ${kwRun.misses.length}/${kwRun.n} soruda (${kwRun.misses.map((m) => m.id).join(", ")}) eşleşme üretemeyip fallback'e düştü; JEV Hibrit yapı bu belirsiz ve yazım hatalı sorguları Aşama 2 LLM seçiciye aktararak Top-1 doğruluğunu yükseltti.`);
  }

  lines.push("");
  return lines.join("\n");
}

async function main() {
  const runs = [];
  console.log(`[eval] 1/3 keyword-only çalıştırılıyor (${GOLDEN.length} soru)...`);
  const kwRun = await runMode("keyword-only", "keyword-only", false);
  runs.push(kwRun);

  let primaryRun = kwRun;

  if (ACTIVE_PROVIDER) {
    console.log(`[eval] 2/3 jev-hybrid (${ACTIVE_MODEL}) çalıştırılıyor...`);
    const hybridRun = await runMode("jev-hybrid", "hybrid", true);
    runs.push(hybridRun);
    primaryRun = hybridRun;

    console.log(`[eval] 3/3 llm-only (${ACTIVE_MODEL}) çalıştırılıyor...`);
    const llmRun = await runMode(`${ACTIVE_PROVIDER}-only`, "llm-only", true);
    runs.push(llmRun);
  } else {
    console.log("[eval] UYARI: GEMINI_API_KEY / OPENROUTER_API_KEY bulunamadı; yalnızca keyword-only raporu üretildi.");
  }

  const report = renderReport(runs, primaryRun);
  const outPath = path.join(ROOT_DIR, "eval_report.md");
  fs.writeFileSync(outPath, report, "utf8");
  console.log(`[eval] Rapor yazıldı: ${outPath}`);
  console.log(
    `[eval] Özet (${primaryRun.modeName}): Top-1=${fmtPct(primaryRun.top1Pct)} | invalid=${fmtPct(primaryRun.invalidPct)} | p95=${primaryRun.p95Latency.toFixed(1)}ms | maliyet=$${primaryRun.avgCostUsd.toFixed(6)}/sorgu`
  );
}

main().catch((err) => {
  console.error("[eval] HATA:", err);
  process.exit(1);
});
