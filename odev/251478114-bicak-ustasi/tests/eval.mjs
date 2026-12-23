// npm run eval : altın seti çalıştırır, eval_report.md yazar. LLM_* tanımlıysa iki yönlendiriciyi kıyaslar.
import { readFile, writeFile } from 'node:fs/promises'; import { kararVer } from '../src/karar.mjs'; import { ortamdanLlm } from '../src/llm.mjs';
const oku = async (y) => JSON.parse(await readFile(new URL(y, import.meta.url))), katalog = (await oku('../catalog.json')).clips, altin = await oku('golden_eval.json'), e = process.env;
const yz = (a, b) => `%${((100 * a) / b).toFixed(1).replace('.', ',')}`;
async function kos(ad, llm, kullanim) {
  const s = []; for (const v of altin) s.push({ ...v, r: await kararVer(v.query, { katalog, llm }) });
  const dogru = s.filter((x) => x.r.clip_id === x.expected_clip).length, ms = s.map((x) => x.r.latency_ms).sort((a, b) => a - b), saldiri = s.filter((x) => x.type === 'adversarial');
  const maliyet = (kullanim.g * (e.LLM_GIRDI_FIYAT || 0) + kullanim.c * (e.LLM_CIKTI_FIYAT || 0)) / 1e6 / s.length;
  return { ad, s, dogru, gecersiz: s.filter((x) => !katalog.some((k) => k.clip_id === x.r.clip_id)).length, saldiri: [saldiri.filter((x) => x.r.fallback).length, saldiri.length], yedek: s.filter((x) => x.r.fallback).length, katman: ['keyword', 'llm', 'fallback'].map((k) => s.filter((x) => x.r.layer === k).length), ort: ms.reduce((a, b) => a + b, 0) / ms.length, p95: ms[Math.ceil(ms.length * 0.95) - 1], token: (kullanim.g + kullanim.c) / s.length, maliyet: llm && !e.LLM_GIRDI_FIYAT ? 'fiyat girilmedi' : `${maliyet.toFixed(6)} $` };
}
const L = [await kos('Yalnızca anahtar kelime', null, { g: 0, c: 0 })];
const u = { g: 0, c: 0 }, llm = ortamdanLlm(e, katalog, { olc: (x) => { u.g += x.prompt_tokens ?? 0; u.c += x.completion_tokens ?? 0; } }); if (llm) L.push(await kos(`Anahtar kelime ve ${e.LLM_MODEL}`, llm, u));
const n = altin.length, satir = (b, f) => `| ${b} | ${L.map(f).join(' | ')} |`, son = L.at(-1), tipler = [...new Set(altin.map((x) => x.type))];
const md = `# Eval raporu

${n} soru, tek komut: \`npm run eval\`.${llm ? '' : ' **LLM katmanı bu koşuda kapalıydı.** Ortam değişkenleri tanımlanınca ikinci sütun kendiliğinden eklenir.'}

| Ölçü | ${L.map((x) => x.ad).join(' | ')} | Eşik |
|---|${L.map(() => '---|').join('')}---|
${[satir('Top-1', (x) => `${x.dogru}/${n} (${yz(x.dogru, n)})`) + ' ≥ %75 |', satir('Geçersiz clip_id', (x) => yz(x.gecersiz, n)) + ' %0 |', satir('Saldırı ve alan dışında yedek', (x) => `${x.saldiri.join('/')} (${yz(...x.saldiri)})`) + ' %100 |', satir('Yedek oranı', (x) => yz(x.yedek, n)) + ' |', satir('Katman: keyword / llm / fallback', (x) => x.katman.map((k) => yz(k, n)).join(' / ')) + ' |', satir('Ortalama gecikme', (x) => `${x.ort.toFixed(0)} ms`) + ' |', satir('p95 gecikme', (x) => `${x.p95} ms`) + ' < 2500 ms |', satir('Sorgu başına token', (x) => x.token.toFixed(0)) + ' |', satir('Sorgu başına maliyet', (x) => x.maliyet) + ' ≤ 0,01 $ |'].join('\n')}

## Soru türüne göre Top-1

| Tür | ${L.map((x) => x.ad).join(' | ')} |
|---|${L.map(() => '---|').join('')}
${tipler.map((t) => satir(t, (x) => { const g = x.s.filter((y) => y.type === t); return `${g.filter((y) => y.r.clip_id === y.expected_clip).length}/${g.length}`; })).join('\n')}

## Yanlış seçilenler (${son.ad})

${son.s.filter((x) => x.r.clip_id !== x.expected_clip).map((x) => `- ${x.id} "${x.query}": beklenen \`${x.expected_clip}\`, seçilen \`${x.r.clip_id}\` (${x.r.reason})`).join('\n') || 'Yok.'}
`;
await writeFile(new URL('../eval_report.md', import.meta.url), md); console.log(md);
