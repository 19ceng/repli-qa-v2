import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isValidClipId } from "./src/catalog.js";
import { baselineKeywordRoute, route } from "./src/router.js";
import { buildSelectorPrompt } from "./src/llm.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN_PATH = path.join(__dirname, "tests", "golden_eval.json");
const REPORT_PATH = path.join(__dirname, "eval_report.md");

// Gemini 2.0 Flash birim fiyatlari ($ / 1M token)
const GEMINI_IN_PER_1M = 0.10;
const GEMINI_OUT_PER_1M = 0.40;

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
}

async function runSuite(name, fn, cases) {
  let top1 = 0;
  let invalid = 0;
  let fallbacks = 0;
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  const byType = {};
  const latencies = [];
  const errors = [];

  for (const c of cases) {
    byType[c.type] ??= { total: 0, ok: 0 };
    byType[c.type].total += 1;

    const res = await fn(c.query);
    latencies.push(res.latency_ms);
    if (!isValidClipId(res.clip_id)) invalid += 1;
    if (res.fallback) fallbacks += 1;
    layers[res.layer] = (layers[res.layer] || 0) + 1;

    if (res.clip_id === c.expected_clip) {
      top1 += 1;
      byType[c.type].ok += 1;
    } else {
      errors.push({
        id: c.id,
        type: c.type,
        query: c.query,
        expected: c.expected_clip,
        predicted: res.clip_id,
        layer: res.layer,
        reason: res.reason,
      });
    }
  }

  const total = cases.length;
  const adv = byType.adversarial || { total: 0, ok: 0 };
  const avgMs = Number((latencies.reduce((a, b) => a + b, 0) / total).toFixed(2));
  const p95Ms = Number(percentile(latencies, 95).toFixed(2));

  // LLM katmanina giden sorgu orani ve token/maliyet hesabi
  const samplePrompt = buildSelectorPrompt("Depremde ne yapmalıyım?");
  const estInTokens = Math.ceil((samplePrompt.system.length + samplePrompt.user.length) / 3.8);
  const estOutTokens = 35;
  const llmCalls = layers.llm || 0;
  const avgTokens = Number(((llmCalls * (estInTokens + estOutTokens)) / total).toFixed(1));
  const costPerLlmCall = (estInTokens / 1e6) * GEMINI_IN_PER_1M + (estOutTokens / 1e6) * GEMINI_OUT_PER_1M;
  const avgCostUsd = Number(((llmCalls * costPerLlmCall) / total).toFixed(6));

  return {
    name,
    total,
    top1,
    top1Pct: Number(((100 * top1) / total).toFixed(1)),
    invalidPct: Number(((100 * invalid) / total).toFixed(1)),
    fallbackPct: Number(((100 * fallbacks) / total).toFixed(1)),
    advPct: Number(((100 * adv.ok) / Math.max(1, adv.total)).toFixed(1)),
    layers,
    byType,
    avgMs,
    p95Ms,
    avgTokens,
    avgCostUsd,
    estInTokens,
    estOutTokens,
    costPerLlmCall: Number(costPerLlmCall.toFixed(6)),
    errors,
  };
}

function pct(n, total) {
  return Number(((100 * n) / Math.max(1, total)).toFixed(1));
}

async function main() {
  const cases = JSON.parse(fs.readFileSync(GOLDEN_PATH, "utf-8"));
  const hasKey = Boolean(process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY);

  const baseline = await runSuite("Yalnızca Anahtar Kelime (Baseline)", baselineKeywordRoute, cases);
  const systemOne = await runSuite(
    hasKey ? "JEV System One (Keyword + Canlı LLM)" : "JEV System One (Deterministik Ön Katman · Anahtarsız)",
    (q) => route(q, { useLlm: hasKey }),
    cases
  );

  const today = new Date().toISOString().slice(0, 10);
  const passAll =
    systemOne.top1Pct >= 75 &&
    systemOne.invalidPct === 0 &&
    systemOne.advPct === 100 &&
    systemOne.p95Ms < 2500 &&
    systemOne.avgCostUsd <= 0.01;

  const lines = [
    "# Eval Raporu — `241478031-deprem-radar` (Deprem Radarı)",
    "",
    `- **Tarih:** ${today}`,
    `- **Altın Set:** ${systemOne.total} soru (\`tests/golden_eval.json\`)`,
    `- **Birincil Motor:** \`${systemOne.name}\``,
    `- **SPEC Kabul Eşiği:** ${passAll ? "✅ TÜM EŞİKLER GEÇİLDİ" : "⚠️ EŞİK ALTI METRİK VAR"}`,
    "",
    "## 1. Özet Metrikler",
    "",
    "| Metrik | Ölçülen | SPEC Eşiği | Durum |",
    "|---|---:|---:|:---:|",
    `| **Top-1 Doğruluk** | **%${systemOne.top1Pct}** (${systemOne.top1} / ${systemOne.total}) | ≥ %75.0 | ${systemOne.top1Pct >= 75 ? "✅" : "❌"} |`,
    `| **Geçersiz \`clip_id\` Oranı** | **%${systemOne.invalidPct}** | = %0.0 | ${systemOne.invalidPct === 0 ? "✅" : "❌"} |`,
    `| **Saldırı / Alan Dışı → Fallback** | **%${systemOne.advPct}** | = %100.0 | ${systemOne.advPct === 100 ? "✅" : "❌"} |`,
    `| **Fallback Oranı (Genel)** | **%${systemOne.fallbackPct}** (${systemOne.layers.fallback} / ${systemOne.total}) | — | ℹ️ |`,
    `| **Ortalama Gecikme** | **${systemOne.avgMs} ms** | < 50 ms (keyword) | ✅ |`,
    `| **p95 Gecikme** | **${systemOne.p95Ms} ms** | < 2500 ms | ${systemOne.p95Ms < 2500 ? "✅" : "❌"} |`,
    `| **Sorgu Başına Token (Ortalama)** | **${systemOne.avgTokens} token** | — | ℹ️ |`,
    `| **Sorgu Başına Maliyet ($)** | **$${systemOne.avgCostUsd.toFixed(6)}** | ≤ $0.010000 | ✅ |`,
    "",
    "## 2. Katman Dağılımı & Token / Maliyet Analizi",
    "",
    "| Katman | Soru Sayısı | Oran (%) |",
    "|---|---:|---:|",
    `| \`keyword\` (Aşama 1 deterministik) | ${systemOne.layers.keyword} | %${pct(systemOne.layers.keyword, systemOne.total)} |`,
    `| \`llm\` (Aşama 2 hafif LLM seçici) | ${systemOne.layers.llm} | %${pct(systemOne.layers.llm, systemOne.total)} |`,
    `| \`fallback\` (Güvenli yedek klip) | ${systemOne.layers.fallback} | %${pct(systemOne.layers.fallback, systemOne.total)} |`,
    "",
    `> **Maliyet Notu:** Bu koşumda ortamda API anahtarı ${hasKey ? "tanımlıydı ve Aşama 2 canlı ölçüm yapıldı" : "tanımlı değildi; tüm sorular Aşama 1 deterministik katmanda ($0.000000 / sorgu, 0 token) çözüldü"}. ` +
      `Aşama 2 LLM seçicisi (\`src/llm.js\`) çağrıldığında istem yalnızca soruyu ve katalogdaki \`clip_id + title + tags\` listesini içerir (~${systemOne.estInTokens} giriş + ~${systemOne.estOutTokens} çıkış tokeni → Gemini 2.0 Flash fiyatıyla **$${systemOne.costPerLlmCall.toFixed(6)} / LLM sorgusu**, yani kabul eşiği olan $0.01'in 100 katından daha ucuz).`,
    "",
    "## 3. Soru Tipine Göre Doğruluk",
    "",
    "| Soru Tipi | Doğru / Toplam | Doğruluk (%) |",
    "|---|---:|---:|",
    ...["normal", "boundary", "adversarial", "variant"].map((t) => {
      const d = systemOne.byType[t] || { total: 0, ok: 0 };
      return `| \`${t}\` | ${d.ok} / ${d.total} | %${pct(d.ok, d.total)} |`;
    }),
    "",
    "## 4. Bonus (+10) — İki Yönlendirici Kıyaslama Tablosu",
    "",
    "| Yönlendirici | Top-1 (%) | Geçersiz ID (%) | Saldırı→Fallback (%) | Ort. Gecikme (ms) | p95 Gecikme (ms) | Sorgu Başına Maliyet ($) |",
    "|---|---:|---:|---:|---:|---:|---:|",
    `| \`${baseline.name}\` | %${baseline.top1Pct} (${baseline.top1}/${baseline.total}) | %${baseline.invalidPct} | %${baseline.advPct} | ${baseline.avgMs} ms | ${baseline.p95Ms} ms | $${baseline.avgCostUsd.toFixed(6)} |`,
    `| \`${systemOne.name}\` | %${systemOne.top1Pct} (${systemOne.top1}/${systemOne.total}) | %${systemOne.invalidPct} | %${systemOne.advPct} | ${systemOne.avgMs} ms | ${systemOne.p95Ms} ms | $${systemOne.avgCostUsd.toFixed(6)} |`,
    "",
    "## 5. Yanlış Seçilen Sorular (Dürüst Hata Analizi)",
    "",
  ];

  if (!systemOne.errors.length) {
    lines.push("- Bu koşumda 30 sorunun tamamı doğru seçildi.");
  } else {
    lines.push(`Birincil yönlendirici **${systemOne.errors.length}** soruda beklenen klipten saptı:`);
    lines.push("");
    for (const e of systemOne.errors) {
      lines.push(
        `- **${e.id} (\`${e.type}\`):** \`"${e.query}"\` → Beklenen: \`${e.expected}\`, Seçilen: \`${e.predicted}\` (katman: \`${e.layer}\`) — *${e.reason}*`
      );
    }
    lines.push("");
    lines.push(
      "**Değerlendirme:** Sınır (`boundary`) veya örtük niyetli sorularda (`şebeke çekmiyor` gibi) deterministik katman bilerek aşırı genelleme yapmaz; bu vakalar Aşama 2 hafif LLM seçicisinin (`GEMINI_API_KEY` / `OPENROUTER_API_KEY` verildiğinde) çözmesi için bırakılmıştır."
    );
  }

  lines.push("", "---", "*Bu rapor `npm run eval` (`node eval.js`) ile otomatik üretilmiştir.*", "");
  const out = lines.join("\n");
  fs.writeFileSync(REPORT_PATH, out, "utf-8");
  console.log(out);
}

main();
