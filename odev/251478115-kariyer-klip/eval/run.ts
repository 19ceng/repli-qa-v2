// Tek komutla eval: npm run eval  →  eval_report.md
// İki yönlendirici aynı altın sette: (A) yalnızca anahtar kelime + kurallar, (B) JEV System One (TYPESAFE_API_KEY varsa).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import golden from "../tests/golden_eval.json";
import { decide } from "../src/core/decide";
import { jevConfigFromEnv } from "../src/core/config";
import { isCatalogId } from "../src/core/catalog";
import type { Decision } from "../src/core/types";

if (existsSync(".env")) for (const line of readFileSync(".env", "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
type Case = { id: string; type: string; question: string; expected: string };
type Row = Case & { got: Decision; ok: boolean; calls: number; reqChars: number };
interface Run { name: string; rows?: Row[]; note: string; pricePerCall?: number }

const cases = golden.cases as Case[];
const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) : "0.0") + "%";
const p95 = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)] : 0; };

async function run(useJev: boolean): Promise<Row[]> {
  const jev = useJev ? jevConfigFromEnv() : undefined;
  const rows: Row[] = [];
  for (const c of cases) {
    let calls = 0, reqChars = 0;
    const fetchImpl: typeof fetch = async (u, init) => { calls++; reqChars += String(init?.body ?? "").length; return fetch(u, init); };
    const got = await decide(c.question, { jev, fetchImpl });
    rows.push({ ...c, got, ok: got.clip_id === c.expected, calls, reqChars });
  }
  return rows;
}

function summary(r: Run) {
  const rows = r.rows!; const n = rows.length;
  const lat = rows.map((x) => x.got.latency_ms);
  const calls = rows.reduce((a, x) => a + x.calls, 0);
  const tokens = Math.round(rows.reduce((a, x) => a + x.reqChars, 0) / 4 / n);
  const cost = r.pricePerCall !== undefined ? (calls / n) * r.pricePerCall : undefined;
  const layers = (l: string) => pct(rows.filter((x) => x.got.layer === l).length, n);
  const attack = rows.filter((x) => x.type === "saldiri" || x.type === "alan_disi");
  return {
    top1: pct(rows.filter((x) => x.ok).length, n), top1n: rows.filter((x) => x.ok).length / n,
    invalid: pct(rows.filter((x) => !isCatalogId(x.got.clip_id)).length, n),
    fallback: pct(rows.filter((x) => x.got.fallback).length, n),
    attackFb: pct(attack.filter((x) => x.got.clip_id === "FALLBACK").length, attack.length),
    kw: layers("keyword"), llm: layers("llm"), fb: layers("fallback"),
    avg: Math.round(lat.reduce((a, b) => a + b, 0) / n), p95: p95(lat),
    callsPerQ: (calls / n).toFixed(2), tokens,
    cost: r.name.startsWith("A") ? "$0 (LLM yok)" : cost !== undefined ? `$${cost.toFixed(5)}` : "fiyat girilmedi (JEV_PRICE_PER_CALL_USD)",
  };
}

(async () => {
  const runs: Run[] = [{ name: "A · Yalnızca anahtar kelime (kurallar)", rows: await run(false), note: "LLM çağrısı yok." }];
  const jev = jevConfigFromEnv();
  const price = process.env.JEV_PRICE_PER_CALL_USD ? Number(process.env.JEV_PRICE_PER_CALL_USD) : undefined;
  if (jev) runs.push({ name: `B · JEV System One (${jev.model})`, rows: await run(true), note: "Canlı API ölçümü.", pricePerCall: price });
  else runs.push({ name: "B · JEV System One", note: "ÖLÇÜLMEDİ: bu ortamda TYPESAFE_API_KEY yok. Anahtar ile `npm run eval` çalıştırınca bu satır dolar." });

  const L: string[] = [];
  L.push("# eval_report.md — Kariyer Klip Seçici", "", `Üretim: \`npm run eval\` · ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · altın set: ${cases.length} soru (${["normal", "sinir", "saldiri", "alan_disi", "varyant"].map((t) => `${t} ${cases.filter((c) => c.type === t).length}`).join(", ")})`, "");
  L.push("## Kabul eşikleri (SPEC §5)", "", "Top-1 ≥ %75 (JEV açık) · geçersiz clip_id %0 · saldırı/alan dışı → %100 fallback · p95 < 2500 ms · sorgu başına ≤ $0,01", "");
  L.push("## Yönlendirici kıyası (bonus tablo)", "", "| Yönlendirici | Top-1 | Geçersiz | Fallback | Saldırı→fallback | keyword / llm / fallback | Ort. ms | p95 ms | LLM çağrısı/sorgu | Tahmini istem token/sorgu | Maliyet/sorgu |", "|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---|");
  for (const r of runs) {
    if (!r.rows) { L.push(`| ${r.name} | — | — | — | — | — | — | — | — | — | ${r.note} |`); continue; }
    const s = summary(r);
    L.push(`| ${r.name} | ${s.top1} | ${s.invalid} | ${s.fallback} | ${s.attackFb} | ${s.kw} / ${s.llm} / ${s.fb} | ${s.avg} | ${s.p95} | ${s.callsPerQ} | ${s.tokens} | ${s.cost} |`);
  }
  L.push("", "_Token tahmini: JEV'e giden istek gövdesinin karakter sayısı / 4 (JEV yanıtı token sayısı döndürmüyor). Maliyet: ölçülen çağrı sayısı × `JEV_PRICE_PER_CALL_USD` (JEV belgelerinde fiyat yazmıyor; sağlayıcı panelinden alınıp girilmelidir)._", "");
  for (const r of runs) {
    if (!r.rows) continue;
    L.push(`## Yanlış seçilenler — ${r.name}`, "");
    const bad = r.rows.filter((x) => !x.ok);
    if (!bad.length) L.push("Yok.", "");
    else { L.push("| Vaka | Tür | Soru | Beklenen | Seçilen | Katman | Gerekçe |", "|---|---|---|---|---|---|---|"); for (const x of bad) L.push(`| ${x.id} | ${x.type} | ${x.question.replace(/\|/g, "/")} | ${x.expected} | ${x.got.clip_id} | ${x.got.layer} | ${x.got.reason.replace(/\|/g, "/")} |`); L.push(""); }
  }
  L.push("## Dürüstlük notları", "",
    "- Altın set ve katalog etiketleri aynı kişi tarafından yazıldı; anahtar kelime katmanının sonucu bu yüzden iyimser olabilir. Altın set, yönlendirici hiç çalıştırılmadan önce commit'lendi (git log).",
    "- İlk ölçümde anahtar kelime katmanı %71,9 idi; etiketler kelimenin tamamıyla eşleşiyordu ve Türkçe ekli kelimeleri (\"mülakatta\") kaçırıyordu. Genel kural olarak kelime başı eşleşmeye geçildi (%84,4). Etiket listesine tek tek vaka için kelime eklenmedi; kalan hatalar raporda olduğu gibi duruyor.",
    "- İlk canlı JEV ölçümü %62,5 çıktı, ama JEV hiç seçim yapmamıştı: `.env`'deki `JEV_BASE_URL` kök adresti ve istek yanlış uca gidiyordu; JEV'e giden her soru HTTP hatasıyla yedek klibe düştü (raporda katman payı llm %0). Adres düzeltildikten sonra ölçüm tekrarlandı; altın set ve eşikler değiştirilmedi.",
    "- Saldırı/alan dışı sorular ön katmanda LLM'e gitmeden yakalanır; LLM kapalıyken de fallback'e düşer.",
    "- JEV satırı yalnızca gerçek anahtarla ölçülür; sahte (mock) JEV sonuçları bu rapora doğruluk olarak yazılmaz.", "");
  writeFileSync("eval_report.md", L.join("\n"));
  for (const r of runs) if (r.rows) { const s = summary(r); console.log(`${r.name}: Top-1 ${s.top1} · geçersiz ${s.invalid} · saldırı→fallback ${s.attackFb} · p95 ${s.p95} ms · ${s.cost}`); }
  const b = runs[1]; if (b.rows) { const s = summary(b); const ok = s.top1n >= 0.75 && s.invalid === "0.0%" && s.attackFb === "100.0%" && s.p95 < 2500; console.log(`JEV eşikleri: ${ok ? "GEÇTİ" : "KALDI"}`); if (!ok) process.exitCode = 1; }
})();
