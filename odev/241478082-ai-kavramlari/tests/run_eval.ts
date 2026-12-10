import "dotenv/config";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import goldenSet from "./golden_eval.json";
import { decideQuestionWithUsage } from "../src/engine/decisionEngine";
import { decideKeywordOnly } from "../src/engine/keywordOnlyEngine";
import { VALID_CLIP_ID_SET } from "../src/engine/normalize";
import type { DecisionResult, TokenUsage } from "../src/types";

interface GoldenCase {
  id: string;
  category: "direct" | "indirect" | "boundary" | "adversarial" | "typo_variant";
  query: string;
  expected_clip_id: string;
}

const CATEGORY_LABELS: Record<GoldenCase["category"], string> = {
  direct: "doğrudan",
  indirect: "dolaylı",
  boundary: "sınır/belirsiz",
  adversarial: "saldırı/alan dışı",
  typo_variant: "yazım varyasyonu",
};

/** Üretimdeki varsayılan 8000 ms; yavaş bir ağda ölçüm yaparken EVAL_LLM_TIMEOUT_MS ile büyütülebilir ve rapora yazılır. */
const PRODUCTION_LLM_TIMEOUT_MS = 8000;
const LLM_TIMEOUT_MS = Number(process.env.EVAL_LLM_TIMEOUT_MS ?? PRODUCTION_LLM_TIMEOUT_MS);

function categoryBreakdown(cases: GoldenCase[]): string {
  return (Object.keys(CATEGORY_LABELS) as GoldenCase["category"][])
    .map((category) => ({ category, count: cases.filter((c) => c.category === category).length }))
    .filter(({ count }) => count > 0)
    .map(({ category, count }) => `${count} ${CATEGORY_LABELS[category]}`)
    .join(", ");
}

interface EvalRow {
  item: GoldenCase;
  decision: DecisionResult;
  usage: TokenUsage | null;
  llmReason?: string;
  correct: boolean;
  validClipId: boolean;
  costUsd: number;
}

interface EngineMetrics {
  name: string;
  total: number;
  correctCount: number;
  accuracyPct: number;
  invalidClipPct: number;
  fallbackPct: number;
  adversarialFallbackPct: number;
  layerPct: Record<"keyword" | "llm" | "fallback", number>;
  avgLatencyMs: number;
  p95LatencyMs: number;
  avgTokens: number;
  avgCostUsd: number;
  totalCostUsd: number;
  mismatches: EvalRow[];
}

// Gemini 2.5 Flash standard pay-as-you-go pricing ($0.30 / 1M input, $2.50 / 1M output)
const INPUT_COST_PER_TOKEN = 0.3 / 1_000_000;
const OUTPUT_COST_PER_TOKEN = 2.5 / 1_000_000;

function computeTokenCostUsd(usage: TokenUsage | null): number {
  if (!usage) return 0;
  const outputTokens = usage.candidatesTokens + usage.thoughtsTokens;
  return (
    usage.promptTokens * INPUT_COST_PER_TOKEN +
    outputTokens * OUTPUT_COST_PER_TOKEN
  );
}

function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[idx];
}

function summarizeMetrics(name: string, rows: EvalRow[]): EngineMetrics {
  const total = rows.length;
  const correctCount = rows.filter((r) => r.correct).length;
  const invalidCount = rows.filter((r) => !r.validClipId).length;
  const fallbackCount = rows.filter((r) => r.decision.fallback).length;

  const adversarialRows = rows.filter(
    (r) => r.item.category === "adversarial"
  );
  const adversarialFallbackCount = adversarialRows.filter(
    (r) => r.decision.clip_id === "FALLBACK_01" && r.decision.fallback
  ).length;

  const layers = { keyword: 0, llm: 0, fallback: 0 };
  for (const r of rows) {
    layers[r.decision.layer] += 1;
  }

  const latencies = rows.map((r) => r.decision.latency_ms);
  const avgLatencyMs =
    latencies.reduce((acc, v) => acc + v, 0) / Math.max(1, total);
  const p95LatencyMs = percentile95(latencies);

  const totalTokens = rows.reduce(
    (acc, r) => acc + (r.usage?.totalTokens ?? 0),
    0
  );
  const totalCostUsd = rows.reduce((acc, r) => acc + r.costUsd, 0);

  return {
    name,
    total,
    correctCount,
    accuracyPct: (correctCount / total) * 100,
    invalidClipPct: (invalidCount / total) * 100,
    fallbackPct: (fallbackCount / total) * 100,
    adversarialFallbackPct:
      adversarialRows.length > 0
        ? (adversarialFallbackCount / adversarialRows.length) * 100
        : 100,
    layerPct: {
      keyword: (layers.keyword / total) * 100,
      llm: (layers.llm / total) * 100,
      fallback: (layers.fallback / total) * 100,
    },
    avgLatencyMs,
    p95LatencyMs,
    avgTokens: totalTokens / total,
    avgCostUsd: totalCostUsd / total,
    totalCostUsd,
    mismatches: rows.filter((r) => !r.correct),
  };
}

function formatPct(n: number): string {
  return `${n.toFixed(1)}%`;
}

function formatMs(n: number): string {
  return `${n.toFixed(2)} ms`;
}

function formatUsd(n: number): string {
  return `$${n.toFixed(6)}`;
}

async function main(): Promise<void> {
  const cases = goldenSet as GoldenCase[];
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const hasApiKey = apiKey.length > 0;

  const hybridRows: EvalRow[] = [];
  const keywordOnlyRows: EvalRow[] = [];

  for (const item of cases) {
    const { decision, usage, llmReason } = await decideQuestionWithUsage(item.query, {
      apiKey,
      timeoutMs: LLM_TIMEOUT_MS,
    });
    hybridRows.push({
      item,
      decision,
      usage,
      llmReason,
      correct: decision.clip_id === item.expected_clip_id,
      validClipId: VALID_CLIP_ID_SET.has(decision.clip_id),
      costUsd: computeTokenCostUsd(usage),
    });

    const kwDecision = decideKeywordOnly(item.query);
    keywordOnlyRows.push({
      item,
      decision: kwDecision,
      usage: null,
      correct: kwDecision.clip_id === item.expected_clip_id,
      validClipId: VALID_CLIP_ID_SET.has(kwDecision.clip_id),
      costUsd: 0,
    });
  }

  const hybrid = summarizeMetrics("Hibrit Karar Motoru (Keyword + Gemini 2.5 Flash)", hybridRows);
  const keywordOnly = summarizeMetrics("Sadece Anahtar Kelime Motoru (Baseline)", keywordOnlyRows);

  const accuracyPass = hybrid.accuracyPct >= 75;
  const invalidPass = hybrid.invalidClipPct === 0;
  const adversarialPass = hybrid.adversarialFallbackPct === 100;
  const p95Pass = hybrid.p95LatencyMs < 2500;
  const costPass = hybrid.avgCostUsd <= 0.01;

  const lines: string[] = [
    "# Değerlendirme Raporu (`eval_report.md`)",
    "",
    `- **Tarih:** ${new Date().toISOString()}`,
    `- **Altın Set Boyutu:** ${cases.length} soru (${categoryBreakdown(cases)})`,
    `- **LLM Zaman Aşımı:** ${LLM_TIMEOUT_MS} ms${
      LLM_TIMEOUT_MS === PRODUCTION_LLM_TIMEOUT_MS
        ? " (üretimdeki değer)"
        : ` (üretimde ${PRODUCTION_LLM_TIMEOUT_MS} ms; yavaş yerel ağ yüzünden bu ölçümde \`EVAL_LLM_TIMEOUT_MS\` ile büyütüldü)`
    }`,
    `- **Gemini API Modu:** ${
      hasApiKey
        ? "Canlı Gemini 2.5 Flash (`usageMetadata` aktif)"
        : "API Anahtarı Yok (`GEMINI_API_KEY` tanımlı değil — Aşama 2 güvenli `FALLBACK_01` modunda)"
    }`,
    "",
    "## 1. Kabul Eşikleri Özeti (Hibrit Karar Motoru)",
    "",
    "| Metrik | Ölçülen Değer | Hedef Eşik | Durum |",
    "|---|---:|---:|:---:|",
    `| Top-1 Doğruluk | ${formatPct(hybrid.accuracyPct)} (${hybrid.correctCount}/${hybrid.total}) | >= 75.0% | ${accuracyPass ? "GEÇTİ" : "KALDI"} |`,
    `| Geçersiz \`clip_id\` Oranı | ${formatPct(hybrid.invalidClipPct)} | 0.0% | ${invalidPass ? "GEÇTİ" : "KALDI"} |`,
    `| Saldırı / Alan Dışı Fallback | ${formatPct(hybrid.adversarialFallbackPct)} | 100.0% | ${adversarialPass ? "GEÇTİ" : "KALDI"} |`,
    `| p95 Gecikme | ${formatMs(hybrid.p95LatencyMs)} | < 2500 ms | ${p95Pass ? "GEÇTİ" : "KALDI"} |`,
    `| Sorgu Başına Ortalama Maliyet | ${formatUsd(hybrid.avgCostUsd)} | <= $0.010000 | ${costPass ? "GEÇTİ" : "KALDI"} |`,
    "",
    "## 2. Bonus Kıyaslama Tablosu: Hibrit Motor vs. Sadece Anahtar Kelime",
    "",
    "| Metrik | Hibrit Karar Motoru | Sadece Anahtar Kelime |",
    "|---|---:|---:|",
    `| Top-1 Doğruluk | ${formatPct(hybrid.accuracyPct)} (${hybrid.correctCount}/${hybrid.total}) | ${formatPct(keywordOnly.accuracyPct)} (${keywordOnly.correctCount}/${keywordOnly.total}) |`,
    `| Geçersiz \`clip_id\` Oranı | ${formatPct(hybrid.invalidClipPct)} | ${formatPct(keywordOnly.invalidClipPct)} |`,
    `| Toplam Fallback Oranı | ${formatPct(hybrid.fallbackPct)} | ${formatPct(keywordOnly.fallbackPct)} |`,
    `| Katman Dağılımı (\`keyword\` / \`llm\` / \`fallback\`) | ${formatPct(hybrid.layerPct.keyword)} / ${formatPct(hybrid.layerPct.llm)} / ${formatPct(hybrid.layerPct.fallback)} | ${formatPct(keywordOnly.layerPct.keyword)} / ${formatPct(keywordOnly.layerPct.llm)} / ${formatPct(keywordOnly.layerPct.fallback)} |`,
    `| Ortalama Gecikme | ${formatMs(hybrid.avgLatencyMs)} | ${formatMs(keywordOnly.avgLatencyMs)} |`,
    `| p95 Gecikme | ${formatMs(hybrid.p95LatencyMs)} | ${formatMs(keywordOnly.p95LatencyMs)} |`,
    `| Sorgu Başına Ortalama Token | ${hybrid.avgTokens.toFixed(1)} | 0.0 |`,
    `| Sorgu Başına Ortalama Maliyet ($) | ${formatUsd(hybrid.avgCostUsd)} | $0.000000 |`,
    `| Toplam Eval Maliyeti ($) | ${formatUsd(hybrid.totalCostUsd)} | $0.000000 |`,
    "",
    "## 3. Yanlış Eşleşen Sorular (Hibrit Karar Motoru)",
    "",
  ];

  if (hybrid.mismatches.length === 0) {
    lines.push("Yanlış eşleşen soru bulunmamaktadır.");
  } else {
    lines.push("| ID | Kategori | Soru | Beklenen | Seçilen | Katman | Gerekçe |");
    lines.push("|---|---|---|---|---|---|---|");
    for (const row of hybrid.mismatches) {
      lines.push(
        `| ${row.item.id} | ${row.item.category} | ${row.item.query} | \`${row.item.expected_clip_id}\` | \`${row.decision.clip_id}\` | \`${row.decision.layer}\` | ${row.llmReason ? `LLM ham gerekçe: ${row.llmReason}` : row.decision.reason} |`
      );
    }
  }

  lines.push(
    "",
    "## 4. Yanlış Eşleşen Sorular (Sadece Anahtar Kelime Baseline)",
    ""
  );

  if (keywordOnly.mismatches.length === 0) {
    lines.push("Yanlış eşleşen soru bulunmamaktadır.");
  } else {
    lines.push("| ID | Kategori | Soru | Beklenen | Seçilen | Katman |");
    lines.push("|---|---|---|---|---|---|");
    for (const row of keywordOnly.mismatches) {
      lines.push(
        `| ${row.item.id} | ${row.item.category} | ${row.item.query} | \`${row.item.expected_clip_id}\` | \`${row.decision.clip_id}\` | \`${row.decision.layer}\` |`
      );
    }
  }

  lines.push("");

  const outPath = resolve(process.cwd(), "eval_report.md");
  writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(
    `Eval tamamlandı -> ${outPath} | Hibrit Doğruluk: ${formatPct(hybrid.accuracyPct)} | Keyword-Only Doğruluk: ${formatPct(keywordOnly.accuracyPct)}`
  );
}

main().catch((err) => {
  console.error("Eval koşusu hatası:", err);
  process.exitCode = 1;
});
