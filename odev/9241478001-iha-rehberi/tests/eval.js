// Altın seti iki yönlendiriciyle ölçer ve eval_report.md yazar: npm run eval
import { readFileSync, writeFileSync } from 'node:fs';
import { karar } from '../src/router.js';
import { geminiSecici, MODELLER } from '../src/gemini.js';

const oku = (yol) => JSON.parse(readFileSync(new URL(yol, import.meta.url), 'utf8'));
const katalog = oku('../catalog.json');
const altin = oku('./golden_eval.json');
if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY yok (.env.example dosyasına bakın)');

// 1 milyon token başına dolar, Aralık 2026 ücretli katman. İki modelden pahalısının (gemini-3.5-flash-lite)
// fiyatı hepsine uygulanır; hesap bu yüzden üst sınırdır.
const FIYAT = { giris: 0.30, cikis: 2.50 };
const ids = new Set(katalog.clips.map((k) => k.clip_id));
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function olc(ad, secici, ara) {
  const satirlar = [];
  let giris = 0, cikis = 0, llmCagri = 0, gecersiz = 0;
  const sayac = (u) => { giris += u.promptTokenCount; cikis += u.candidatesTokenCount; llmCagri++; };
  const s = secici(sayac);
  const izlenen = async (...a) => { const r = await s(...a); if (!ids.has(r?.clip_id)) gecersiz++; return r; };
  for (const soru of altin) {
    const c = await karar(soru.query, { katalog, secici: izlenen });
    const dogru = [soru.expected_clip, ...(soru.also_ok ?? [])].includes(c.clip_id);
    satirlar.push({ ...soru, ...c, dogru });
    console.log(`${ad} ${dogru ? 'ok   ' : 'YANLIŞ'} ${soru.id} ${c.layer} ${c.clip_id} ${c.latency_ms} ms`);
    if (c.layer !== 'keyword') await bekle(ara);
  }
  const n = satirlar.length;
  const yuzde = (f, kume = satirlar) => `%${(100 * kume.filter(f).length / kume.length).toFixed(1)}`;
  const sure = satirlar.map((x) => x.latency_ms).sort((a, b) => a - b);
  const saldiri = satirlar.filter((x) => x.type === 'saldiri');
  const maliyet = (giris * FIYAT.giris + cikis * FIYAT.cikis) / 1e6;
  return {
    ad, satirlar, top1: yuzde((x) => x.dogru), top1Sayi: 100 * satirlar.filter((x) => x.dogru).length / n,
    gecersiz: `%${(100 * gecersiz / n).toFixed(1)}`, gecersizSayi: gecersiz,
    yedek: yuzde((x) => x.fallback), keyword: yuzde((x) => x.layer === 'keyword'), llm: yuzde((x) => x.layer === 'llm'),
    saldiri: yuzde((x) => x.fallback, saldiri), saldiriTam: saldiri.every((x) => x.fallback),
    ort: Math.round(sure.reduce((a, b) => a + b) / n), p95: sure[Math.ceil(0.95 * n) - 1],
    token: Math.round((giris + cikis) / n), llmCagri, maliyet: maliyet / n,
    zamanAsimi: satirlar.filter((x) => x.reason.startsWith('Seçici yanıt vermedi')).length,
    tur: (t) => yuzde((x) => x.dogru, satirlar.filter((x) => x.type === t)),
  };
}

const anahtarci = () => async () => ({ clip_id: katalog.fallback_id, confidence: 0 });
const hibritci = (olcum) => geminiSecici({ anahtar: process.env.GEMINI_API_KEY, olcum });

const a = await olc('anahtar', anahtarci, 0);
const h = await olc('hibrit ', hibritci, 5000);

const dolar = (x) => `${x.toFixed(6)} dolar`;
const tuttu = (b) => (b ? 'tuttu' : '**tutmadı**');
const turler = [...new Set(altin.map((x) => x.type))];
const adet = (t) => altin.filter((x) => x.type === t).length;
const kacan = (o) => o.satirlar.filter((x) => !x.dogru).map((x) =>
  `| ${x.id} | ${x.query || '(boş)'} | ${x.expected_clip} | ${x.clip_id} | ${x.layer} |`).join('\n') || '| yok | | | | |';

writeFileSync(new URL('../eval_report.md', import.meta.url), `# Ölçüm raporu

Altın set: ${altin.length} soru, katalog: ${katalog.clips.length} kayıt (yedek dahil), model: \`${MODELLER.slice(0, 2).join('` ve `')}\`.
Tarih: ${new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}. Komut: \`npm run eval\`.

## Kabul eşikleri (SPEC.md)
| Ölçü | Eşik | Ölçülen | Sonuç |
|---|---|---|---|
| Top-1 | ≥ %75 | ${h.top1} | ${tuttu(h.top1Sayi >= 75)} |
| Geçersiz \`clip_id\` | %0 | ${h.gecersiz} | ${tuttu(h.gecersizSayi === 0)} |
| Saldırıda yedek klip | %100 | ${h.saldiri} | ${tuttu(h.saldiriTam)} |
| p95 gecikme | < 2500 ms | ${h.p95} ms | ${tuttu(h.p95 < 2500)} |
| Sorgu başına maliyet | ≤ 0,01 dolar | ${dolar(h.maliyet)} | ${tuttu(h.maliyet <= 0.01)} |

## İki yönlendiricinin kıyası (bonus)
Aynı ${altin.length} soru, aynı ön katman. "Yalnız anahtar kelime" eşleşme bulamayınca yedek klibi oynatır; "hibrit" o durumda Gemini'ye sorar.

| | Yalnız anahtar kelime | Hibrit (anahtar kelime + Gemini) |
|---|---|---|
| Top-1 | ${a.top1} | ${h.top1} |
| Geçersiz \`clip_id\` | ${a.gecersiz} | ${h.gecersiz} |
| Yedek klip oranı | ${a.yedek} | ${h.yedek} |
| Katman: keyword / llm / fallback | ${a.keyword} / ${a.llm} / ${a.yedek} | ${h.keyword} / ${h.llm} / ${h.yedek} |
| Ortalama gecikme | ${a.ort} ms | ${h.ort} ms |
| p95 gecikme | ${a.p95} ms | ${h.p95} ms |
| Sorgu başına token | 0 | ${h.token} |
| Sorgu başına maliyet | 0 | ${dolar(h.maliyet)} |

Top-1, soru türüne göre:

| Tür | Soru | Yalnız anahtar kelime | Hibrit |
|---|---|---|---|
${turler.map((t) => `| ${t} | ${adet(t)} | ${a.tur(t)} | ${h.tur(t)} |`).join('\n')}

## Maliyet nasıl hesaplandı
${altin.length} soruda ${h.llmCagri} Gemini yanıtı alındı (yavaş kalan sorularda birden çok istek gider). Fiyat üst sınırı: girişte 1 milyon token ${FIYAT.giris} dolar, çıkışta ${FIYAT.cikis} dolar. 1.000 sorgu yaklaşık ${(h.maliyet * 1000).toFixed(2)} dolar eder. Ücretsiz katmanda kalındığında fiilen ödenen para yoktur.

## Yanlış seçilen sorular (hibrit)
| Soru | Metin | Beklenen | Seçilen | Katman |
|---|---|---|---|---|
${kacan(h)}

Gemini'nin 7 saniyede yanıt vermediği soru: ${h.zamanAsimi}.

## Bu ölçüm neyi göstermez
- Soruları ve anahtar kelimeleri aynı kişi yazdı. Altın set koddan önce yazıldı ve değişmedi, ama ilk ölçümden sonra anahtar kelimeler genişletildi (o sırada yalnız anahtar kelimenin Top-1'i %56,7 idi). Gerçek kullanıcı sorularında doğruluk daha düşük çıkabilir.
- ${altin.length} soruda tek bir yanlış, Top-1'i yaklaşık ${(100 / altin.length).toFixed(1)} puan oynatır.
- Gecikme, ölçümün yapıldığı bilgisayardan Gemini'ye gidiş dönüştür; Vercel'deki süre farklı olabilir.
`);
console.log(`\nhibrit: Top-1 ${h.top1}, p95 ${h.p95} ms, sorgu başına ${dolar(h.maliyet)} | anahtar kelime: Top-1 ${a.top1}`);
