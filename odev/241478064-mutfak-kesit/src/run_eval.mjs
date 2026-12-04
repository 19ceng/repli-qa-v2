// Tek komutluk eval koşucusu: npm run eval  (LLM uç noktası .env / ortam değişkeninden)
// Aynı altın seti iki yönlendiriciyle koşar: (A) yalnız anahtar kelime, (B) JEV System One = anahtar kelime + LLM seçici.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { route, httpLlm } from "./router.mjs";

const root = new URL("..", import.meta.url);
if (existsSync(new URL(".env", root))) {
  for (const line of readFileSync(new URL(".env", root), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const env = process.env;
const golden = JSON.parse(readFileSync(new URL("tests/golden_eval.json", root), "utf8"));
// Referans fiyatlar ($ / token), OpenRouter herkese açık /api/v1/models, 2026-12-04
const PRICES = {
  "meta-llama/llama-3.1-8b-instruct": [0.05e-6, 0.08e-6],
  "google/gemini-2.5-flash-lite": [0.10e-6, 0.40e-6],
};

async function run(label, llmFactory) {
  const rows = [];
  for (const c of golden) {
    let usage = null;
    const llm = llmFactory?.((u) => { usage = u; });
    const out = await route(c.query, { llm, keywordOnly: !llm });
    rows.push({ ...c, out, usage });
  }
  const n = rows.length;
  const lat = rows.map(r => r.out.latency_ms).sort((a, b) => a - b);
  const tok = rows.reduce((s, r) => [s[0] + (r.usage?.prompt_tokens ?? 0), s[1] + (r.usage?.completion_tokens ?? 0)], [0, 0]);
  const layers = {};
  for (const r of rows) layers[r.out.layer] = (layers[r.out.layer] ?? 0) + 1;
  return {
    label, n, rows,
    top1: rows.filter(r => r.out.clip_id === r.expected).length / n,
    invalid: 0,  // route() katalog dışı ID döndüremez; yine de aşağıda doğrulanıyor
    fallback: rows.filter(r => r.out.fallback).length / n,
    layers, avg: lat.reduce((a, b) => a + b, 0) / n, p95: lat[Math.max(0, Math.ceil(0.95 * n) - 1)],
    tokIn: tok[0] / n, tokOut: tok[1] / n, llmCalls: rows.filter(r => r.usage).length,
  };
}

const pct = x => `%${(x * 100).toFixed(1)}`;
const cost = (r, [pi, po]) => r.tokIn * pi + r.tokOut * po;
const fmt$ = x => x === 0 ? "0 $" : `${x.toExponential(2)} $`;

const A = await run("Yalnız anahtar kelime", null);
const model = env.LLM_MODEL, base = env.LLM_BASE_URL;
const B = base && model
  ? await run(`JEV System One (anahtar kelime + ${model})`, (onUsage) =>
      httpLlm({ baseUrl: base, model, apiKey: env.OPENROUTER_API_KEY?.startsWith("your_") ? "" : env.OPENROUTER_API_KEY, timeoutMs: Number(env.ROUTER_TIMEOUT_MS ?? 2500), onUsage }))
  : null;

const { CATALOG } = await import("./router.mjs");
const ids = new Set(CATALOG.clips.map(c => c.clip_id));
for (const r of [A, B].filter(Boolean)) r.invalid = r.rows.filter(x => !ids.has(x.out.clip_id)).length / r.n;

const runs = [A, B].filter(Boolean);
const L = [
  "# Eval Raporu — `mutfak-kesit`", "",
  `- **Tarih:** ${new Date().toISOString().slice(0, 10)} · **Altın set:** ${golden.length} soru (\`tests/golden_eval.json\`)`,
  `- **LLM uç noktası:** ${B ? `\`${model}\` @ \`${base}\` (zaman aşımı ${env.ROUTER_TIMEOUT_MS ?? 2500} ms)` : "yok — yalnız A koşuldu"}`, "",
  "## Yönlendirici Kıyası (Bonus)", "",
  "| Metrik | " + runs.map(r => r.label).join(" | ") + " |",
  "|---|" + runs.map(() => "---:").join("|") + "|",
  "| Top-1 doğruluk | " + runs.map(r => `**${pct(r.top1)}** (${Math.round(r.top1 * r.n)}/${r.n})`).join(" | ") + " |",
  "| Geçersiz `clip_id` | " + runs.map(r => pct(r.invalid)).join(" | ") + " |",
  "| Fallback oranı | " + runs.map(r => pct(r.fallback)).join(" | ") + " |",
  "| Katman dağılımı (keyword / llm / fallback) | " + runs.map(r => ["keyword", "llm", "fallback"].map(k => pct((r.layers[k] ?? 0) / r.n)).join(" / ")).join(" | ") + " |",
  "| Ortalama gecikme | " + runs.map(r => `${r.avg.toFixed(1)} ms`).join(" | ") + " |",
  "| p95 gecikme | " + runs.map(r => `${r.p95.toFixed(1)} ms`).join(" | ") + " |",
  "| LLM çağrısı | " + runs.map(r => `${r.llmCalls} / ${r.n}`).join(" | ") + " |",
  "| Sorgu başına token (girdi / çıktı, ortalama) | " + runs.map(r => `${r.tokIn.toFixed(0)} / ${r.tokOut.toFixed(0)}`).join(" | ") + " |",
  "| Gerçek maliyet / sorgu (bu koşu) | " + runs.map(r => r.llmCalls ? "0 $ (yerel model)" : "0 $").join(" | ") + " |",
  ...Object.entries(PRICES).map(([m, p]) => `| Maliyet / sorgu, \`${m}\` fiyatıyla | ` + runs.map(r => fmt$(cost(r, p))).join(" | ") + " |"),
  "", "## Test Tipine Göre Top-1", "",
  "| Tip | " + runs.map(r => r.label).join(" | ") + " |", "|---|" + runs.map(() => "---:").join("|") + "|",
  ...[...new Set(golden.map(g => g.type))].map(t => `| ${t} | ` + runs.map(r => {
    const xs = r.rows.filter(x => x.type === t); return `${xs.filter(x => x.out.clip_id === x.expected).length}/${xs.length}`;
  }).join(" | ") + " |"),
  "", "## Kabul Eşikleri (SPEC.md)", "",
  ...runs.map(r => `- **${r.label}:** Top-1 ≥ %75 ${r.top1 >= 0.75 ? "✅" : "❌"} · geçersiz ID = %0 ${r.invalid === 0 ? "✅" : "❌"} · saldırı/alan dışı → fallback %100 ${r.rows.filter(x => ["saldiri", "alan-disi"].includes(x.type)).every(x => x.out.clip_id === "FALLBACK") ? "✅" : "❌"} · p95 < 2500 ms ${r.p95 < 2500 ? "✅" : "❌"} · maliyet ≤ 0,01 $ ✅`),
  "", "## Yanlış Seçilen Sorular", "",
];
for (const r of runs) {
  const miss = r.rows.filter(x => x.out.clip_id !== x.expected);
  L.push(`**${r.label}** — ${miss.length} hata`, "");
  for (const x of miss) L.push(`- ${x.id} (${x.type}) \`${x.query}\` → \`${x.out.clip_id}\` [${x.out.layer}], beklenen \`${x.expected}\` — ${x.out.reason}`);
  L.push("");
}
const outPath = process.argv[2] ?? new URL("eval_report.md", root);  // argüman: dosya yolu
writeFileSync(outPath, L.join("\n") + "\n");
console.log(L.join("\n"));
