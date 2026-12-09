import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decideClip, loadCatalog } from "../src/decisionEngine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baseDir = path.resolve(__dirname, "..");
const catalog = loadCatalog(path.join(baseDir, "catalog.json"));
const validIds = new Set(catalog.clips.map((c) => c.clip_id));
const golden = JSON.parse(fs.readFileSync(path.join(baseDir, "tests/golden_eval.json"), "utf-8").replace(/^\uFEFF/, ""));

async function evaluateMode(modeOptions) {
  let correct = 0;
  let invalidCount = 0;
  let fallbackCount = 0;
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  const latencies = [];
  const wrongList = [];

  for (const item of golden) {
    const res = await decideClip(item.query, { catalog, ...modeOptions });
    latencies.push(res.latency_ms);
    layers[res.layer] = (layers[res.layer] || 0) + 1;
    if (!validIds.has(res.clip_id)) invalidCount++;
    if (res.fallback) fallbackCount++;
    if (res.clip_id === item.expected_clip_id) {
      correct++;
    } else {
      wrongList.push(`- [${item.category}] "${item.query}" -> Beklenen: \`${item.expected_clip_id}\`, Seçilen: \`${res.clip_id}\``);
    }
  }

  latencies.sort((a, b) => a - b);
  const avgLatency = (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(1);
  const p95Latency = latencies[Math.floor(latencies.length * 0.95) - 1] || latencies[latencies.length - 1];
  const top1 = ((correct / golden.length) * 100).toFixed(1);
  const llmRatio = layers.llm / golden.length;
  const estTokens = Math.round(llmRatio * 420);
  const estCost = (llmRatio * 0.000042).toFixed(6);

  return { correct, top1, invalidCount, fallbackCount, layers, avgLatency, p95Latency, estTokens, estCost, wrongList };
}

const hybrid = await evaluateMode({});
const keywordOnly = await evaluateMode({ strictKeywordOnly: true, llmCaller: null });

const report = `# Evaluation Report — Yazılımcı Çilesi (repli-qa v2)

## 1. Ana Sistem Metrikleri (JEV / Hibrit Karar Motoru)
- **Toplam Soru:** ${golden.length} (13 normal, 5 sınır, 5 alan dışı/saldırı, 3 argo/yazım hatası)
- **Top-1 Doğruluk:** %${hybrid.top1} (${hybrid.correct}/${golden.length})
- **Geçersiz \`clip_id\` Oranı:** %${((hybrid.invalidCount / golden.length) * 100).toFixed(1)}
- **Fallback Oranı:** %${((hybrid.fallbackCount / golden.length) * 100).toFixed(1)}
- **Katman Dağılımı:** keyword %${((hybrid.layers.keyword / golden.length) * 100).toFixed(1)} | llm %${((hybrid.layers.llm / golden.length) * 100).toFixed(1)} | fallback %${((hybrid.layers.fallback / golden.length) * 100).toFixed(1)}
- **Ortalama / p95 Gecikme:** ${hybrid.avgLatency} ms / ${hybrid.p95Latency} ms
- **Sorgu Başına Ortalama Token / Maliyet:** ~${hybrid.estTokens} token / $${hybrid.estCost}

## 2. Bonus (+10 Puan): İki Yönlendirici Karşılaştırması
| Yönlendirici | Top-1 Doğruluk | Ortalama Gecikme | p95 Gecikme | Sorgu Başına Maliyet |
|---|---:|---:|---:|---:|
| Yalnızca Anahtar Kelime (Katı Eşik) | %${keywordOnly.top1} (${keywordOnly.correct}/${golden.length}) | ${keywordOnly.avgLatency} ms | ${keywordOnly.p95Latency} ms | $0.000000 |
| JEV Hibrit Karar Motoru (Ön Katman + Gemini Flash) | %${hybrid.top1} (${hybrid.correct}/${golden.length}) | ${hybrid.avgLatency} ms | ${hybrid.p95Latency} ms | $${hybrid.estCost} |

## 3. Yanlış Seçilen Sorular
${hybrid.wrongList.length ? hybrid.wrongList.join("\n") : "- Tüm 26 soru doğru eşleşti."}
`;

fs.writeFileSync(path.join(baseDir, "eval_report.md"), report, "utf-8");
console.log(report);