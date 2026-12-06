// Arayüz: soru → bekleme döngüsü → seçilen kesit tam aralığında (start–end) gömülü oynatıcıda.
// Sunucu yalnızca clip_id döndürür; oynatılacak video/aralık/transkript katalogdan okunur.
const MIN_WAIT_MS = Number(new URLSearchParams(location.search).get('wait') ?? 800);
const EXAMPLES = ['Am akoru nasıl basılır?', 'fa majör', 'F akoru çok zor, kolay yolu var mı', 'gitarımı nasıl akort ederim',
  'parmaklarım tellere değince ses boğuk çıkıyor', 'C7 akoru', 'bugün hava nasıl?'];
const LAYER_TR = { keyword: 'anahtar kelime', llm: 'LLM (Gemini)', fallback: 'güvenli fallback' };

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let byId = new Map();

async function loadCatalog() {
  const data = await (await fetch('/catalog.json')).json();
  byId = new Map(data.clips.map((c) => [c.clip_id, c]));
  $('count').textContent = `${data.clips.length} klip`;
  for (const c of data.clips) {
    const li = document.createElement('li');
    li.textContent = `${c.title} · ${c.end_s - c.start_s} sn`;
    $('catalog').append(li);
  }
}

async function route(query) {
  try {
    const res = await fetch('/api/route', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const out = await res.json();
    if (!byId.has(out.clip_id)) throw new Error('katalog dışı clip_id');
    return out;
  } catch (err) {
    // İstemci güvenlik ağı: sunucuya ulaşılamasa da kullanıcı yine katalogdaki fallback klibini görür.
    return { clip_id: 'FALLBACK_ISTEK', reason: `sunucuya ulaşılamadı (${err.message})`, layer: 'fallback', latency_ms: 0, tokens: 0, cost_usd: 0 };
  }
}

function play(clip) {
  const params = new URLSearchParams({ start: clip.start_s, end: clip.end_s, autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 });
  $('player').innerHTML = '';
  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${clip.video_id}?${params}`;
  frame.title = clip.title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture';
  frame.allowFullscreen = true;
  $('player').append(frame);
}

function show(out) {
  const clip = byId.get(out.clip_id);
  $('meta').hidden = false;
  $('clip-title').textContent = `${clip.title} (${clip.start_s}–${clip.end_s}. sn)`;
  $('layer').textContent = LAYER_TR[out.layer] ?? out.layer;
  $('layer').dataset.layer = out.layer;
  $('latency').textContent = `karar: ${out.latency_ms} ms`;
  $('cost').textContent = out.tokens ? `${out.tokens} token · $${out.cost_usd.toFixed(6)}` : 'LLM kullanılmadı · $0';
  $('reason').textContent = out.reason;
  $('source').href = clip.source_url;
  $('transcript').textContent = clip.transcript;
  play(clip);
}

$('ask').addEventListener('submit', async (e) => {
  e.preventDefault();
  const query = $('query').value.trim();
  $('send').disabled = true;
  $('player').innerHTML = '';
  $('meta').hidden = true;
  $('stage').classList.add('waiting');
  $('idle-text').textContent = 'Katalogda doğru kesit aranıyor…';
  const [out] = await Promise.all([route(query), sleep(MIN_WAIT_MS)]);
  $('stage').classList.remove('waiting');
  show(out);
  $('send').disabled = false;
});

for (const q of EXAMPLES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = q;
  b.addEventListener('click', () => { $('query').value = q; $('ask').requestSubmit(); });
  $('chips').append(b);
}

loadCatalog();
