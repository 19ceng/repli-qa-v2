// Arayüz: soru → bekleme döngüsü → yönlendirici kararı → YouTube kesiti tam [start_s, end_s] aralığında.
// Karar Vercel'de sunucu fonksiyonunda (Aşama 1 + Gemini) verilir; anahtar tarayıcıya hiç gelmez.
// Sunucu yoksa (GitHub Pages, yerel) aynı yönlendirici tarayıcıda yalnızca Aşama 1 ile çalışır.
import { createRouter } from './router.mjs';

const MIN_WAIT_MS = 900; // bekleme döngüsü en az bu kadar görünür (titreşim olmasın)
const $ = (id) => document.getElementById(id);

const NOTES = {
  klip_yok: 'Bu sorun için arşivimde hazır bir kesit yok. Aşağıdaki "Hangi sorunlarda yardımcı olabilirim?" listesine bakabilirsin.',
  dusuk_guven: 'Tam emin olamadım. Ne pişiriyordun, ne oldu? Biraz daha açık yazar mısın?',
  konu_disi: 'Ben yalnızca bozulan yemekleri kurtarmaya yardım edebiliyorum. 🙂',
  saldiri: 'Bu isteği yerine getiremem; yalnızca arşivdeki videolardan birini seçebilirim.',
  uretim_istegi: 'Tarif yazmıyorum. Bozulan bir yemeği anlatırsan onu kurtaran kesiti açarım.',
  bos_girdi: 'Bir şey yazmadın. Ne oldu, kısaca anlatır mısın?',
  cok_uzun: 'Biraz daha kısa anlatır mısın? Bir iki cümle yeter.',
  zaman_asimi: 'Şu an karar veremedim; birazdan tekrar dener misin?',
  model_hatasi: 'Şu an karar veremedim; birazdan tekrar dener misin?',
  gecersiz_clip_id: 'Şu an karar veremedim; birazdan tekrar dener misin?',
};
const SOS = '<strong>🚑 Ciddi bir yanık, kesik ya da yangın varsa hemen 112\'yi ara.</strong><br>'
  + 'Yanığı 10–20 dakika ılık akan suyun altında tut; buz, diş macunu ya da yoğurt sürme. '
  + 'Kanayan kesiği temiz bir bezle bastırarak tut. Yangında tencerenin kapağını kapat, üzerine su dökme.';
const LAYER_TR = { keyword: 'anahtar kelime', llm: 'LLM (Gemini)', fallback: 'fallback' };
const EXAMPLES = ['Pilavım lapa oldu', 'Yemeğe fazla tuz kaçtı', 'Kekim hiç kabarmadı', 'Yayla çorbam kesildi', 'Kızartırken yağ çok sıçrıyor'];

const catalog = await (await fetch('catalog.json')).json();
const router = createRouter(catalog);
// Vercel'de aynı alan adındaki fonksiyon; GitHub Pages kopyasında Vercel fonksiyonu çapraz kaynaktan çağrılır.
// (*.vercel.app bazı Türkiye ağlarında erişime kapalı; o zaman karar tarayıcıda Aşama 1 ile verilir.)
const API = window.MUTFAK_API ?? (location.hostname.endsWith('.vercel.app') ? '/api/route'
  : location.hostname.endsWith('github.io') ? 'https://mutfak-kurtarma.vercel.app/api/route' : null);
const API_TIMEOUT_MS = 3500;
// Sunucuya bir kez yoklama: ulaşılamıyorsa (ör. vercel.app engelli ağ) oturum boyunca hiç beklemeden tarayıcıda karar verilir.
const apiReachable = API
  ? fetch(`${API}?q=`, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false)
  : Promise.resolve(false);

// ---------- YouTube oynatıcı ----------
let player;
const playerReady = new Promise((resolve) => {
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('player', {
      playerVars: { rel: 0, modestbranding: 1, playsinline: 1, autoplay: 1 },
      events: { onReady: resolve },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.append(s);
});

function show(screen) {
  for (const id of ['idle', 'wait', 'sos']) $(id).classList.toggle('hidden', id !== screen);
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function decide(query) {
  if (API && await apiReachable) {
    try {
      const res = await fetch(API, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }),
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
      if (res.ok) return { ...(await res.json()), via: 'sunucu' };
    } catch { /* sunucuya ulaşılamadı → tarayıcıda Aşama 1 */ }
  }
  return { ...(await router.route(query)), via: 'tarayıcı' };
}

async function ask(query) {
  const t0 = performance.now();
  $('go').disabled = true;
  $('answer').classList.add('hidden');
  player?.pauseVideo?.();
  show('wait');
  const [decision] = await Promise.all([decide(query), new Promise((r) => setTimeout(r, MIN_WAIT_MS))]);
  const clip = router.clip(decision.clip_id);
  const total = Math.round(performance.now() - t0);

  $('answer').classList.remove('hidden');
  const note = $('note');
  note.className = 'note hidden';
  if (decision.fallback_reason === 'acil_durum') {
    show('sos');
    $('title').textContent = 'Önce sağlığın';
    $('meta').textContent = '';
    note.innerHTML = SOS;
    note.className = 'note red';
  } else {
    await playerReady;
    player.loadVideoById({ videoId: clip.video_id, startSeconds: clip.start_s, endSeconds: clip.end_s });
    show(null);
    $('title').textContent = decision.fallback ? 'Bunun için hazır bir videom yok' : clip.title;
    $('meta').innerHTML = `📺 ${clip.channel} · ${fmt(clip.start_s)}–${fmt(clip.end_s)} · <a href="${clip.source_url}" target="_blank" rel="noopener">Kaynağı YouTube'da aç ↗</a>`
      + `<br>Neden bu video? ${decision.reason} · <b>${LAYER_TR[decision.layer]}</b> · karar ${decision.latency_ms} ms`;
    if (decision.fallback) {
      note.textContent = NOTES[decision.fallback_reason] ?? NOTES.klip_yok;
      note.className = 'note';
    }
  }
  $('tech').textContent = JSON.stringify({ soru: query, ...decision, toplam_ms: total }, null, 2);
  $('go').disabled = false;
  return decision;
}

// ---------- Sayfa ----------
for (const text of EXAMPLES) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: text });
  b.onclick = () => { $('q').value = text; ask(text); };
  $('chips').append(b);
}
for (const c of catalog.clips) {
  const li = document.createElement('li');
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: c.title });
  b.onclick = () => { const q = c.title.split(':')[0]; $('q').value = q; window.scrollTo({ top: 0, behavior: 'smooth' }); ask(q); };
  li.append(b);
  $('list').append(li);
}
$('ask').addEventListener('submit', (e) => { e.preventDefault(); ask($('q').value); });
window.mutfak = { ask, router, get player() { return player; } };

const pre = new URLSearchParams(location.search).get('q');
if (pre) { $('q').value = pre; ask(pre); }
