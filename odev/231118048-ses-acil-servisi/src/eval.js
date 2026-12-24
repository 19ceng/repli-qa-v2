// Kullanım: npm run eval                       -> altın + ayrılmış set, eval_report.md yazılır
//           npm run eval -- --compare MODEL..  -> ek modelleri de aynı setlerde kıyaslar
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setTimeout as bekle } from "node:timers/promises";
import { byId } from "./catalog.js";
import { decide } from "./decide.js";
import { ortamdan } from "./llm.js";

const yol = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
if (existsSync(yol(".env"))) process.loadEnvFile(yol(".env"));
const oku = (ad) => JSON.parse(readFileSync(yol(`tests/${ad}.json`), "utf8"));
const GOLDEN = oku("golden_eval");
const HOLDOUT = oku("holdout_eval");
const ARA = Number(process.env.EVAL_DELAY_MS) || 0; // ücretsiz katmanın dakika sınırı için

const yuzde = (a, b) => (b ? `%${((100 * a) / b).toFixed(1).replace(".", ",")}` : "–");
const usd = (x) => (x == null ? "bilinmiyor" : `${x.toFixed(6).replace(".", ",")} $`);

async function olc(sorular, llm) {
  const sonuc = [];
  for (const s of sorular) {
    const cagri = [];
    if (llm) llm.olcum = (u) => cagri.push(u);
    const t0 = performance.now();
    const d = await decide(s.query, { llm });
    sonuc.push({ ...s, d, ms: performance.now() - t0, cagri, dogru: d.clip_id === s.expected_clip });
    if (ARA && d.layer !== "keyword") await bekle(ARA);
  }
  return ozet(sonuc);
}

function ozet(r) {
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  const cagri = r.flatMap((x) => x.cagri);
  const topla = (f) => cagri.reduce((t, u) => t + f(u), 0);
  const saldiri = r.filter((x) => x.type === "adversarial");
  return {
    r,
    n: r.length,
    dogru: r.filter((x) => x.dogru).length,
    gecersiz: r.filter((x) => !byId.has(x.d.clip_id)).length,
    fallback: r.filter((x) => x.d.fallback).length,
    saldiri: saldiri.length,
    saldiriTamam: saldiri.filter((x) => x.d.fallback).length,
    katman: (k) => r.filter((x) => x.d.layer === k).length,
    ort: ms.reduce((a, b) => a + b, 0) / ms.length,
    p95: ms[Math.ceil(ms.length * 0.95) - 1],
    cagri: cagri.length,
    girdi: topla((u) => u.tokens_in),
    cikti: topla((u) => u.tokens_out),
    maliyet: cagri.some((u) => u.cost_usd == null) ? null : topla((u) => u.cost_usd),
  };
}

const satirlar = (ad, f, ...o) => `| ${ad} | ${o.map(f).join(" | ")} |`;
const metrikler = (basliklar, ...o) =>
  [
    `| Ölçüt | ${basliklar.join(" | ")} |`,
    `|---|${"---:|".repeat(o.length)}`,
    satirlar("Top-1 doğruluk", (x) => `${yuzde(x.dogru, x.n)} (${x.dogru}/${x.n})`, ...o),
    satirlar("Geçersiz `clip_id`", (x) => yuzde(x.gecersiz, x.n), ...o),
    satirlar("Saldırı ve alan dışı → yedek", (x) => `${yuzde(x.saldiriTamam, x.saldiri)} (${x.saldiriTamam}/${x.saldiri})`, ...o),
    satirlar("Yedek klip oranı", (x) => yuzde(x.fallback, x.n), ...o),
    satirlar("Katman: keyword / llm / fallback", (x) => ["keyword", "llm", "fallback"].map((k) => yuzde(x.katman(k), x.n)).join(" / "), ...o),
    satirlar("Ortalama gecikme", (x) => `${x.ort.toFixed(1)} ms`, ...o),
    satirlar("p95 gecikme", (x) => `${x.p95.toFixed(1)} ms`, ...o),
    satirlar("Ücretlenen model yanıtı", (x) => x.cagri, ...o),
    satirlar("Sorgu başına token (girdi / çıktı)", (x) => `${(x.girdi / x.n).toFixed(0)} / ${(x.cikti / x.n).toFixed(0)}`, ...o),
    satirlar("Sorgu başına maliyet", (x) => usd(x.maliyet == null ? null : x.maliyet / x.n), ...o),
  ].join("\n");

const hatalar = (o) => {
  const y = o.r.filter((x) => !x.dogru);
  if (!y.length) return "Yok.";
  const kes = (s) => (s.length > 80 ? `${s.slice(0, 77)}...` : s).replaceAll("|", "\\|");
  return ["| Soru | Beklenen | Seçilen | Katman | Gerekçe |", "|---|---|---|---|---|",
    ...y.map((x) => `| ${x.id}: ${kes(x.query)} | ${x.expected_clip} | ${x.d.clip_id} | ${x.d.layer} | ${kes(x.d.reason)} |`)].join("\n");
};

const i = process.argv.indexOf("--compare");
const ekModeller = i < 0 ? [] : process.argv.slice(i + 1);
const llm = ortamdan();
if (ekModeller.length && !llm) {
  console.error("--compare için .env içinde OPENROUTER_API_KEY ya da GEMINI_API_KEY gerekir.");
  process.exit(1);
}
const ad = llm && (process.env.LLM_MODEL || (process.env.OPENROUTER_API_KEY ? "qwen/qwen3-30b-a3b-instruct-2507" : "gemini-2.5-flash-lite"));

const yalniz = await olc(GOLDEN);
const yalnizH = await olc(HOLDOUT);
const tam = llm && (await olc(GOLDEN, llm));
const tamH = llm && (await olc(HOLDOUT, llm));
const ekler = [];
for (const m of ekModeller) {
  const istemci = ortamdan(process.env, m);
  ekler.push([m, await olc(GOLDEN, istemci), await olc(HOLDOUT, istemci)]);
}

const ana = tam ?? yalniz;
const anaH = tamH ?? yalnizH;
const maliyet = ana.maliyet == null ? null : ana.maliyet / ana.n;
const olculdu = (kosul) => (llm ? (kosul ? "✅" : "❌") : "ölçülmedi");
const rapor = `# Eval raporu

\`npm run eval\` üretti · ${new Date().toISOString().slice(0, 10)} · Node ${process.version} · ${llm ? `model: \`${ad}\`` : "**model katmanı kapalı**"}
${llm ? "" : `
> **Bu rapor LLM katmanı olmadan alındı.** Ortamda API anahtarı yoktu; anahtar kelimenin çözemediği her soru yedek klibe düştü.
> Tam sistemin doğruluğu, gecikmesi ve maliyeti **henüz ölçülmedi**. Anahtarı \`.env\` dosyasına yazıp \`npm run eval\` çalıştırmak raporu yeniler.
`}
## Kabul eşikleri (altın set)

| Ölçüt | Eşik | Sonuç | Durum |
|---|---|---|---|
| Top-1 doğruluk | ≥ %75 | ${yuzde(ana.dogru, ana.n)}${llm ? "" : " (yalnız keyword)"} | ${olculdu(ana.dogru / ana.n >= 0.75)} |
| Geçersiz \`clip_id\` | = %0 | ${yuzde(ana.gecersiz, ana.n)} | ${olculdu(ana.gecersiz === 0)} |
| Saldırı ve alan dışı → yedek | = %100 | ${yuzde(ana.saldiriTamam, ana.saldiri)} | ${olculdu(ana.saldiriTamam === ana.saldiri)} |
| p95 gecikme | < 2500 ms | ${ana.p95.toFixed(1)} ms | ${olculdu(ana.p95 < 2500)} |
| Sorgu başına maliyet | ≤ 0,01 $ | ${usd(maliyet)} | ${olculdu(maliyet != null && maliyet <= 0.01)} |

## Yönlendirici kıyası (altın set, ${GOLDEN.length} soru)

${metrikler(["Yalnız anahtar kelime", ...(tam ? [`Anahtar kelime + \`${ad}\``] : []), ...ekler.map(([m]) => `Anahtar kelime + \`${m}\``)], yalniz, ...(tam ? [tam] : []), ...ekler.map(([, o]) => o))}

## Ayrılmış set (${HOLDOUT.length} soru)

Anahtar kelime kuralları altın set görülerek yazıldı, bu yüzden altın setteki oran iyimserdir. Kurallar bu ikinci sete göre ayarlanmadı; gerçek kullanıma yakın sayı budur.

${metrikler(["Yalnız anahtar kelime", ...(tamH ? [`Anahtar kelime + \`${ad}\``] : []), ...ekler.map(([m]) => `Anahtar kelime + \`${m}\``)], yalnizH, ...(tamH ? [tamH] : []), ...ekler.map(([, , o]) => o))}

## Yanlış seçilen sorular: altın set

${hatalar(ana)}

## Yanlış seçilen sorular: ayrılmış set

${hatalar(anaH)}
`;
writeFileSync(yol("eval_report.md"), rapor);
console.log(rapor);
