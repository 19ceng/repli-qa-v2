// Arayüz: soru → bekleme döngüsü → /api/route kararı → YouTube gömülü oynatıcıda start_s..end_s aralığı.
const $ = (id) => document.getElementById(id);
const MIN_WAIT_MS = 900; // bekleme döngüsünün görünür kalması için (gecikme ölçümüne dahil değildir)
let catalog = null;
let player = null;
let ytReady = null;

function loadYouTubeApi() {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => resolve(null);
    document.head.append(s);
  });
  return ytReady;
}

function fmt(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function show(el, on) { el.hidden = !on; }

async function playClip(clip) {
  const YT = await loadYouTubeApi();
  show($('player-wrap'), true);
  const opts = { videoId: clip.video_id, startSeconds: clip.start_s, endSeconds: clip.end_s };
  if (!YT) {
    $('player').innerHTML = '';
    const f = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${encodeURIComponent(clip.video_id)}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0`;
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.title = clip.title;
    $('player').append(f);
    return;
  }
  if (player) { player.loadVideoById(opts); return; }
  player = new YT.Player('player', {
    videoId: clip.video_id,
    playerVars: { start: clip.start_s, end: clip.end_s, autoplay: 1, rel: 0, playsinline: 1 },
    events: { onReady: (e) => { e.target.loadVideoById(opts); } },
  });
}

function render(d) {
  const clip = d.clip;
  $('layer').textContent = `katman: ${d.layer}`;
  $('layer').className = `badge layer-${d.layer}`;
  $('latency').textContent = `karar: ${d.latency_ms} ms`;
  $('confidence').textContent = `güven: ${d.confidence}`;
  show($('fallback'), d.fallback);
  $('clip-title').textContent = clip.title;
  $('reason').textContent = d.reason;
  const a = $('source');
  a.href = `${clip.source_url}&t=${clip.start_s}s`;
  a.textContent = `${clip.channel} — ${clip.source_title}`;
  $('range').textContent = `aralık ${fmt(clip.start_s)}–${fmt(clip.end_s)} (${clip.end_s - clip.start_s} sn)`;
  $('range-note').textContent = clip.range_note || '';
  $('transcript').textContent = clip.transcript || 'Transkript henüz eklenmedi (bkz. README → Damıtma).';
  show($('result'), true);
}

async function ask(query) {
  show($('idle'), false);
  show($('result'), false);
  if (player && player.pauseVideo) player.pauseVideo();
  show($('player-wrap'), false);
  show($('wait'), true);
  $('ask-button').disabled = true;
  const started = Date.now();
  let data;
  try {
    const r = await fetch('/api/route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    data = await r.json();
    if (!data.clip || !catalog?.clips.some((c) => c.clip_id === data.clip.clip_id)) throw new Error('katalog dışı cevap');
  } catch (err) {
    // İstemci tarafı güvenli fallback: yine yalnızca katalogdaki fallback kaydı oynar.
    const fb = catalog?.clips.find((c) => c.clip_id === catalog.fallback_clip_id);
    data = { clip_id: fb?.clip_id, clip: fb, layer: 'fallback', fallback: true, confidence: 0, latency_ms: Date.now() - started,
             reason: `Sunucuya ulaşılamadı (${err.message}); istemci tarafı güvenli fallback.` };
  }
  const left = MIN_WAIT_MS - (Date.now() - started);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
  show($('wait'), false);
  $('ask-button').disabled = false;
  if (data.clip) { render(data); await playClip(data.clip); }
}

$('ask-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('query').value.trim();
  if (!q) { $('query').reportValidity(); return; }
  ask(q);
});
document.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { $('query').value = b.dataset.q; ask(b.dataset.q); }));

fetch('/api/catalog').then((r) => r.json()).then((c) => {
  catalog = c;
  $('status').textContent = `${c.clips.length - 1} klip + 1 fallback · karar katmanları: keyword → llm → fallback`;
}).catch(() => { $('status').textContent = 'Katalog yüklenemedi.'; });
loadYouTubeApi();
