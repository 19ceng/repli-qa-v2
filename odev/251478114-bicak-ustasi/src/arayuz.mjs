import { kararVer } from './karar.mjs';
const $ = (i) => document.getElementById(i), katalog = (await (await fetch('catalog.json')).json()).clips;
const KATMAN = { keyword: 'anahtar kelime', llm: 'model seçti', fallback: 'yedek klip' }, sn = (s) => `${Math.floor(s / 60)}.${String(s % 60).padStart(2, '0')}`;
const el = (ad, oz = {}, ...c) => { const e = Object.assign(document.createElement(ad), oz); e.append(...c); return e; };
let sira = 0, sunucuVar = true;
// Sunucu varsa kararı o verir (LLM anahtarı oradadır). GitHub Pages'te yoktur, aynı motor tarayıcıda LLM'siz çalışır.
async function karar(soru) {
  if (sunucuVar) try { const y = await fetch('api/sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ soru }), signal: AbortSignal.timeout(5000) }); if (y.ok) return await y.json(); if (y.status === 404 || y.status === 405) sunucuVar = false; } catch { /* yerel motora geç */ }
  return kararVer(soru, { katalog });
}
async function sor(soru) {
  const bu = ++sira; $('soru').value = soru; $('sonuc').replaceChildren(); $('bekle').hidden = false;
  const bas = performance.now(), [r] = await Promise.all([karar(soru), new Promise((t) => setTimeout(t, 900))]); // bekleme döngüsü göz kırpması gibi kaybolmasın
  if (bu !== sira) return;
  const k = katalog.find((x) => x.clip_id === r.clip_id) ?? katalog.find((x) => x.fallback), id = new URL(k.source_url).searchParams.get('v');
  const f = el('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?start=${k.start_s}&end=${k.end_s}&autoplay=1&rel=0&playsinline=1`, title: k.title, allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin' });
  $('bekle').hidden = true;
  $('sonuc').replaceChildren(el('div', { className: r.fallback ? 'yedek' : '' }, el('div', { className: 'cerceve' }, f), el('h2', { textContent: k.title }), el('p', { textContent: `Neden bu klip? ${r.reason}.` }), el('p', { className: 'bilgi' }, el('a', { href: `${k.source_url}&t=${k.start_s}s`, target: '_blank', rel: 'noopener', textContent: `Kaynak: ${sn(k.start_s)}-${sn(k.end_s)}` }), el('span', { textContent: `Karar: ${KATMAN[r.layer]}` }), el('span', { textContent: `${r.latency_ms} ms`, title: 'Karar süresi' }))));
}
for (const s of ['Yemeklik soğan nasıl doğranır?', 'Fesleğeni ince ince nasıl kıyarım?', 'Hasselback patates nasıl kesilir?', 'Mercimek çorbası tarifi ver']) $('ornek').append(el('li', {}, el('button', { type: 'button', textContent: s, onclick: () => sor(s) })));
$('form').onsubmit = (o) => { o.preventDefault(); sor($('soru').value); };
