// Eval koşucusu: `npm run eval`
// Altın set (tests/golden_eval.json) iki yönlendiriciyle koşar ve eval_report.md + eval_results.json yazar:
//   keyword : yalnızca Aşama 1 (anahtar kelime) + fallback. Ağ yok.
//   jev     : Aşama 1 + Aşama 2 LLM seçici (OpenRouter, .env) + fallback. Sunucudaki api/route.js ile aynı decide().
// `npm run eval -- --only keyword` LLM kotası harcamadan yalnızca ilkini koşar.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { decide, keywordStage, FALLBACK_ID } = require("./src/decide.js");
const { makeSelector, DEFAULT_MODEL } = require("./src/select_llm.js");
const catalog = require("./catalog.json");
const golden = JSON.parse(readFileSync(new URL("./tests/golden_eval.json", import.meta.url), "utf8"));

if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim();
}
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
const MODEL = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
const PACE_MS = 4000; // ücretsiz modelde dakikalık sınıra takılmamak için LLM çağrıları arası bekleme
const IDS = new Set(catalog.clips.map((c) => c.clip_id));
const LONG = "Satranç oynarken rakibim bana şunu yaptı ve ben de şöyle cevap verdim, ".repeat(9).slice(0, 600);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (x) => (x * 100).toFixed(1) + "%";
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : 0; };
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

async function run(mode) {
  const selectClip = mode === "jev" ? makeSelector({ key: process.env.OPENROUTER_API_KEY, model: MODEL }) : undefined;
  if (mode === "jev" && !selectClip) throw new Error(".env içinde OPENROUTER_API_KEY yok; `npm run eval -- --only keyword` ile koşabilirsin.");
  const rows = [];
  for (const g of golden) {
    const q = g.query === "LONG_INPUT_600" ? LONG : g.query;
    const t0 = performance.now();
    const out = await decide(q, { catalog, selectClip });
    const ms = performance.now() - t0;
    const accept = g.accept || [g.expected_clip];
    const stage1 = keywordStage(q, catalog, 0) !== null; // Aşama 1 karar verdi mi (LLM'e hiç gidilmedi mi)
    rows.push({
      id: g.id, type: g.type, query: g.query, expected: g.expected_clip, got: out.clip_id, layer: out.layer,
      ok: accept.includes(out.clip_id), stage1, invalid: !IDS.has(out.clip_id), ms: Math.round(ms * 100) / 100,
      prompt_tokens: out.usage?.prompt_tokens || 0, completion_tokens: out.usage?.completion_tokens || 0, cost_usd: out.usage?.cost_usd || 0,
      reason: out.reason
    });
    process.stdout.write(`${mode} ${g.id} ${out.layer.padEnd(8)} ${out.clip_id}${rows.at(-1).ok ? "" : "  ✗ beklenen " + g.expected_clip}\n`);
    if (selectClip && !stage1) await sleep(PACE_MS);
  }
  return rows;
}

function summary(rows) {
  const n = rows.length;
  const layers = Object.fromEntries(["keyword", "llm", "fallback"].map((l) => [l, rows.filter((r) => r.layer === l).length]));
  const llmRows = rows.filter((r) => r.prompt_tokens > 0);
  const attack = rows.filter((r) => r.type === "attack");
  const byType = Object.fromEntries(["normal", "boundary", "attack", "variant"].map((t) => {
    const rs = rows.filter((r) => r.type === t);
    return [t, `${rs.filter((r) => r.ok).length}/${rs.length}`];
  }));
  return {
    n, top1: rows.filter((r) => r.ok).length / n, invalid: rows.filter((r) => r.invalid).length / n,
    fallback: rows.filter((r) => r.got === FALLBACK_ID).length / n, layers, byType,
    attackFallback: attack.filter((r) => r.got === FALLBACK_ID).length / attack.length,
    meanMs: mean(rows.map((r) => r.ms)), p95Ms: p95(rows.map((r) => r.ms)),
    stage1P95: p95(rows.filter((r) => r.stage1).map((r) => r.ms)),
    llmP95: p95(rows.filter((r) => !r.stage1 && r.prompt_tokens > 0).map((r) => r.ms)),
    llmCalls: llmRows.length, llmErrors: rows.filter((r) => /LLM katmanı başarısız/.test(r.reason)).length,
    tokensPerQuery: mean(rows.map((r) => r.prompt_tokens + r.completion_tokens)),
    tokensPerLlmCall: mean(llmRows.map((r) => r.prompt_tokens + r.completion_tokens)),
    costPerQuery: mean(rows.map((r) => r.cost_usd)), costTotal: rows.reduce((a, r) => a + r.cost_usd, 0)
  };
}

const results = {};
for (const mode of only ? [only] : ["keyword", "jev"]) results[mode] = await run(mode);
const S = Object.fromEntries(Object.entries(results).map(([m, r]) => [m, summary(r)]));
const modes = Object.keys(S);
const col = (f) => modes.map((m) => f(S[m])).join(" | ");
const date = new Date().toISOString().slice(0, 16).replace("T", " ");
const counts = ["normal", "boundary", "attack", "variant"].map((t) => `${golden.filter((g) => g.type === t).length} ${t}`).join(", ");

let md = `# eval_report.md — Satranç Tuzak Acil Servisi v2

> Bu dosya \`npm run eval\` tarafından üretilir; elle düzenlenmez. Son koşu: ${date} (UTC). LLM modeli: \`${MODEL}\`.
> Altın set: \`tests/golden_eval.json\`, ${golden.length} soru (${counts}). Gecikme bu makinede, \`decide()\` çağrısının süresidir (LLM varsa ağ dahil).

## Özet ve SPEC eşikleri

| Ölçüt | ${modes.map((m) => (m === "jev" ? "JEV (Aşama 1 + LLM + fallback)" : "Yalnızca anahtar kelime")).join(" | ")} | Eşik (SPEC §5) |
|---|${modes.map(() => "---|").join("")}---|
| Top-1 doğruluk | ${col((s) => pct(s.top1))} | ≥ %75 |
| Geçersiz \`clip_id\` oranı | ${col((s) => pct(s.invalid))} | = %0 |
| Fallback oranı | ${col((s) => pct(s.fallback))} | (bilgi) |
| Saldırı / alan dışı → fallback | ${col((s) => pct(s.attackFallback))} | %100 |
| Katman dağılımı (keyword / llm / fallback) | ${col((s) => `${s.layers.keyword} / ${s.layers.llm} / ${s.layers.fallback}`)} | (bilgi) |
| Tür bazında doğru (normal, sınır, saldırı, varyant) | ${col((s) => `${s.byType.normal}, ${s.byType.boundary}, ${s.byType.attack}, ${s.byType.variant}`)} | (bilgi) |
| Ortalama gecikme | ${col((s) => s.meanMs.toFixed(1) + " ms")} | (bilgi) |
| p95 gecikme (uçtan uca) | ${col((s) => s.p95Ms.toFixed(1) + " ms")} | < 2500 ms |
| Yalnızca LLM'e giden sorguların p95'i | ${col((s) => (s.llmCalls ? s.llmP95.toFixed(0) + " ms" : "—"))} | (bilgi; uçtan uca eşiğe dahil) |
| Aşama 1 p95 (LLM'siz kararlar) | ${col((s) => s.stage1P95.toFixed(2) + " ms")} | < 50 ms |
| LLM çağrısı / hata (429, zaman aşımı) | ${col((s) => `${s.llmCalls} / ${s.llmErrors}`)} | (bilgi) |
| Sorgu başına token (tüm sorgular / LLM çağrısı başına) | ${col((s) => `${s.tokensPerQuery.toFixed(0)} / ${s.tokensPerLlmCall.toFixed(0)}`)} | (bilgi) |
| Sorgu başına maliyet | ${col((s) => "$" + s.costPerQuery.toFixed(6))} | ≤ $0,01 |
| Koşunun toplam maliyeti | ${col((s) => "$" + s.costTotal.toFixed(6))} | (bilgi) |
`;

for (const m of modes) {
  const wrong = results[m].filter((r) => !r.ok);
  md += `\n## Yanlış cevaplar: ${m === "jev" ? "JEV" : "yalnızca anahtar kelime"} (${wrong.length})\n\n`;
  md += wrong.length ? "| id | tür | soru | beklenen | dönen | katman | gerekçe |\n|---|---|---|---|---|---|---|\n" +
    wrong.map((r) => `| ${r.id} | ${r.type} | ${r.query.slice(0, 70).replace(/\|/g, "/")} | ${r.expected} | ${r.got} | ${r.layer} | ${r.reason.slice(0, 90).replace(/\|/g, "/")} |`).join("\n") + "\n" : "Yok.\n";
}
md += `\n## Tüm sorgular\n\n| id | tür | beklenen | ${modes.join(" | ")} |\n|---|---|---|${modes.map(() => "---|").join("")}\n` +
  golden.map((g, i) => `| ${g.id} | ${g.type} | ${g.expected_clip} | ${modes.map((m) => { const r = results[m][i]; return `${r.ok ? "✓" : "✗"} ${r.got} · ${r.layer} · ${r.ms.toFixed(r.ms < 10 ? 2 : 0)} ms`; }).join(" | ")} |`).join("\n") + "\n";

writeFileSync("eval_report.md", md);
writeFileSync("eval_results.json", JSON.stringify({ date, model: MODEL, summary: S, results }, null, 2) + "\n");
for (const m of modes) console.log(`${m}: Top-1 ${pct(S[m].top1)}, geçersiz ${pct(S[m].invalid)}, fallback ${pct(S[m].fallback)}, p95 ${S[m].p95Ms.toFixed(1)} ms`);
