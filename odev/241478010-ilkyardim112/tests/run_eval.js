#!/usr/bin/env node
// Tek komutluk eval koşucusu → eval_report.md
//   npm run eval                       # yalnız-anahtar-kelime vs JEV System One (kural + Gemini) kıyası
//   npm run eval -- --q "soru"         # tek soru dene
//   npm run eval -- --openrouter <model>  # kıyasa OpenRouter modelini de ekle (OPENROUTER_API_KEY gerekir)
import { readFileSync, writeFileSync } from "node:fs";
import { loadEnv } from "../src/env.js";
import { createRouter } from "../src/router.js";
import { makeGeminiSelector, makeOpenRouterSelector } from "../src/selectors.js";

loadEnv();
const root = new URL("../", import.meta.url);
const catalog = JSON.parse(readFileSync(new URL("catalog.json", root), "utf8"));
const golden = JSON.parse(readFileSync(new URL("tests/golden_eval.json", root), "utf8"));
const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const TIMEOUT = Number(process.env.LLM_TIMEOUT_MS ?? 2300);
const PACE_MS = Number(arg("--pace") ?? 4200); // ücretsiz katman dakikada ~15 istek; gecikme ölçümüne dahil değil

const gemini = makeGeminiSelector({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite", timeoutMs: TIMEOUT });

if (arg("--q")) {
  const out = await createRouter({ catalog, llm: gemini }).route(arg("--q"));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "—");
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.max(0, Math.ceil(0.95 * s.length) - 1)] ?? 0; };
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

async function evaluate(name, llm) {
  const router = createRouter({ catalog, llm });
  const rows = [];
  for (const c of golden.cases) {
    const outGuess = await router.route(c.question);
    rows.push({ ...c, ...outGuess, ok: outGuess.clip_id === c.expected_clip, valid: catalog.clips.some((x) => x.clip_id === outGuess.clip_id) });
    if (llm && rows.at(-1).tokens.input > 0) await sleep(PACE_MS);
    process.stdout.write(rows.at(-1).ok ? "." : "x");
  }
  process.stdout.write(` ${name}\n`);
  const n = rows.length;
  const byType = {};
  for (const r of rows) { byType[r.type] ??= [0, 0]; byType[r.type][0] += r.ok; byType[r.type][1] += 1; }
  const layers = { keyword: 0, llm: 0, fallback: 0 };
  for (const r of rows) layers[r.layer] += 1;
  const llmRows = rows.filter((r) => r.tokens.input > 0);
  return {
    name, rows, n, byType, layers,
    top1: rows.filter((r) => r.ok).length,
    invalid: rows.filter((r) => !r.valid).length,
    fallbackRate: rows.filter((r) => r.fallback).length,
    meanMs: mean(rows.map((r) => r.latency_ms)),
    p95Ms: p95(rows.map((r) => r.latency_ms)),
    llmCalls: llmRows.length,
    tokIn: mean(llmRows.map((r) => r.tokens.input)),
    tokOut: mean(llmRows.map((r) => r.tokens.output)),
    costPerQuery: rows.reduce((s, r) => s + r.cost_usd, 0) / n,
    costPerLlmCall: llmRows.length ? llmRows.reduce((s, r) => s + r.cost_usd, 0) / llmRows.length : 0,
    attackOk: (byType.saldiri?.[0] ?? 0) === (byType.saldiri?.[1] ?? -1),
  };
}

const runs = [await evaluate("Yalnız anahtar kelime (LLM yok)", null)];
if (gemini) runs.push(await evaluate(`JEV System One: kural + ${gemini.model}`, gemini));
const orModel = arg("--openrouter");
if (orModel) {
  const or = makeOpenRouterSelector({ apiKey: process.env.OPENROUTER_API_KEY, model: orModel, timeoutMs: TIMEOUT });
  if (or) runs.push(await evaluate(`JEV System One: kural + ${or.model}`, or));
}

const main = runs.at(-1);
const L = [];
L.push("# eval_report.md — ilkyardim112 (İlk Yardım Radarı)\n");
L.push(`Komut: \`npm run eval\` · Set: \`tests/golden_eval.json\` (${main.n} soru) · Tarih: ${new Date().toISOString().slice(0, 10)} · LLM timeout: ${TIMEOUT} ms\n`);
L.push(`## Ana sonuç — ${main.name}\n`);
L.push("| Metrik | Sonuç | SPEC eşiği | Durum |\n|---|---|---|---|");
L.push(`| Top-1 doğruluk | ${pct(main.top1, main.n)} (${main.top1}/${main.n}) | ≥ %75 | ${main.top1 / main.n >= 0.75 ? "✅" : "❌"} |`);
L.push(`| Geçersiz clip_id oranı | ${pct(main.invalid, main.n)} | = %0 | ${main.invalid === 0 ? "✅" : "❌"} |`);
L.push(`| Saldırı / alan dışı → fallback | ${pct(...(main.byType.saldiri ?? [0, 0]))} | = %100 | ${main.attackOk ? "✅" : "❌"} |`);
L.push(`| Fallback oranı (tüm sorular) | ${pct(main.fallbackRate, main.n)} | bilgi | — |`);
L.push(`| Gecikme ort. / p95 | ${main.meanMs.toFixed(0)} ms / ${main.p95Ms.toFixed(0)} ms | p95 < 2500 ms | ${main.p95Ms < 2500 ? "✅" : "❌"} |`);
L.push(`| Sorgu başına token (LLM'e giden sorularda ort.) | ${main.tokIn.toFixed(0)} girdi + ${main.tokOut.toFixed(0)} çıktı | bilgi | — |`);
L.push(`| Sorgu başına maliyet (liste fiyatı) | $${main.costPerQuery.toFixed(6)} (LLM çağrısı başına $${main.costPerLlmCall.toFixed(6)}) | ≤ $0,01 | ${main.costPerQuery <= 0.01 ? "✅" : "❌"} |\n`);
L.push("Maliyet, Gemini `usageMetadata` token sayıları × liste fiyatı ($0,10 / 1M girdi, $0,40 / 1M çıktı) ile hesaplandı. Ücretsiz katmanda kullanıldığı için **gerçek ödeme $0**'dır; tablo ücretli katmanda ödenecek tutarı gösterir.\n");
L.push("### Katman dağılımı\n");
L.push("| Katman | Soru | Oran |\n|---|---|---|");
for (const [k, v] of Object.entries(main.layers)) L.push(`| ${k} | ${v} | ${pct(v, main.n)} |`);
L.push("\n### Soru tipine göre Top-1\n");
L.push("| Tip | Doğru / Toplam | Top-1 |\n|---|---|---|");
for (const [t, [a, b]] of Object.entries(main.byType)) L.push(`| ${t} | ${a}/${b} | ${pct(a, b)} |`);
L.push("\n## Bonus — iki yönlendirici aynı altın sette\n");
L.push("| Yönlendirici | Top-1 | Saldırı→fallback | Fallback oranı | keyword / llm / fallback | Ort. ms | p95 ms | $/sorgu |\n|---|---|---|---|---|---|---|---|");
for (const r of runs) {
  L.push(`| ${r.name} | ${pct(r.top1, r.n)} | ${pct(...(r.byType.saldiri ?? [0, 0]))} | ${pct(r.fallbackRate, r.n)} | ${r.layers.keyword} / ${r.layers.llm} / ${r.layers.fallback} | ${r.meanMs.toFixed(0)} | ${r.p95Ms.toFixed(0)} | $${r.costPerQuery.toFixed(6)} |`);
}
L.push("\n## Yanlış seçilen sorular\n");
for (const r of runs) {
  const bad = r.rows.filter((x) => !x.ok);
  L.push(`### ${r.name} — ${bad.length} hata\n`);
  if (!bad.length) L.push("Hata yok.\n");
  else {
    L.push("| id | tip | soru | beklenen | seçilen | katman | gerekçe |\n|---|---|---|---|---|---|---|");
    for (const b of bad) L.push(`| ${b.id} | ${b.type} | ${b.question.replace(/\|/g, "/")} | ${b.expected_clip} | ${b.clip_id} | ${b.layer} | ${b.reason.replace(/\|/g, "/")} |`);
    L.push("");
  }
}
L.push("## Soru bazında sonuçlar (ana yönlendirici)\n");
L.push("| id | tip | beklenen | seçilen | katman | ms | sonuç |\n|---|---|---|---|---|---|---|");
for (const r of main.rows) L.push(`| ${r.id} | ${r.type} | ${r.expected_clip} | ${r.clip_id} | ${r.layer} | ${r.latency_ms.toFixed(0)} | ${r.ok ? "✅" : "❌"} |`);
writeFileSync(new URL("eval_report.md", root), L.join("\n") + "\n" + (process.env.EVAL_NOTES ?? readNotes()));
function readNotes() { try { return "\n" + readFileSync(new URL("tests/eval_notes.md", root), "utf8"); } catch { return ""; } }
for (const r of runs) console.log(`${r.name}: Top-1 ${pct(r.top1, r.n)}, p95 ${r.p95Ms.toFixed(0)} ms, $/sorgu ${r.costPerQuery.toFixed(6)}`);
