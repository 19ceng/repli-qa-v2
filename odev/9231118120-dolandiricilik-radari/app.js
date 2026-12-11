// Browser side: ask /api/decide, show the waiting loop while it decides, then play the chosen
// catalog clip at exactly [start_s, end_s]. The browser never holds an API key.
const $ = (id) => document.getElementById(id);
const MIN_WAIT_MS = 1100; // keep the waiting loop visible long enough to be seen
const CLIENT_TIMEOUT_MS = 6000;
const IDLE_TEXT = 'Bir durum yazdığında burada, seçilen klip oynayacak.';

let catalog = null;

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function loadCatalog() {
  try {
    catalog = await (await fetch('catalog.json')).json();
    const n = catalog.clips.length - 1;
    $('cat-count').textContent = n;
    $('cat-count-top').textContent = n;
    $('cat-list').innerHTML = catalog.clips
      .map((c) => `<li data-id="${c.clip_id}"><span class="t">${escapeHtml(c.title)}</span>`
        + `<span class="d">${c.end_s - c.start_s} sn</span>`
        + `<span class="m">${c.clip_id} · ${escapeHtml(c.channel || '')}</span></li>`)
      .join('');
  } catch {
    $('cat-count').textContent = '?';
  }
}

// Mark the decision path in the "Nasıl karar verir" column.
const GUARD_REASON = /^(Boş|Girdi \d+|Prompt injection|Kötüye kullanım)/;
const LAYER_LABEL = {
  guard: 'I → IV · ön katman reddetti',
  keyword: 'II · anahtar kelime',
  llm: 'III · Gemini seçti',
  fallback: 'IV · güvenli klip',
};
function decisionPath(r) {
  if (!r) return { active: [], passed: [], label: '' };
  if (r.layer === 'keyword') return { active: ['keyword'], passed: ['guard'], label: LAYER_LABEL.keyword };
  if (r.layer === 'llm') return { active: ['llm'], passed: ['guard', 'keyword'], label: LAYER_LABEL.llm };
  if (GUARD_REASON.test(r.reason || '')) return { active: ['guard', 'fallback'], passed: [], label: LAYER_LABEL.guard };
  return { active: ['fallback'], passed: ['guard', 'keyword', 'llm'], label: LAYER_LABEL.fallback };
}
function showPipeline(r) {
  const { active, passed } = decisionPath(r);
  $('pipeline').classList.toggle('decided', !!r);
  for (const li of $('pipeline').children) {
    li.classList.toggle('active', active.includes(li.dataset.step));
    li.classList.toggle('passed', passed.includes(li.dataset.step));
  }
}

function setWaiting(on, text) {
  showPipeline(null);
  $('radar').classList.toggle('busy', on);
  $('radar').classList.remove('hidden');
  $('player').classList.add('hidden');
  $('player').innerHTML = '';
  $('radar-text').textContent = text;
  $('go').disabled = on;
  $('result').classList.add('hidden');
  $('idle-cap').classList.remove('hidden');
}

// If the API itself is unreachable, the client still plays the catalog's fallback clip.
function clientFallback(reason, latency) {
  const clip = catalog?.clips.find((c) => c.clip_id === (catalog.fallback_clip_id || 'FALLBACK_01'));
  return { clip_id: clip?.clip_id, clip, layer: 'fallback', fallback: true, confidence: 0, reason, latency_ms: latency, usage: { cost_usd: 0 } };
}

async function decide(q) {
  const t0 = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), CLIENT_TIMEOUT_MS);
  try {
    const res = await fetch('api/decide', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    const why = e.name === 'AbortError' ? 'zaman aşımı' : e.message;
    return clientFallback(`Sunucuya ulaşılamadı (${why}), güvenli klip`, Math.round(performance.now() - t0));
  } finally {
    clearTimeout(timer);
  }
}

const videoId = (url) => new URL(url).searchParams.get('v');

function play(r) {
  const c = r.clip;
  const src = `https://www.youtube.com/embed/${videoId(c.source_url)}?start=${c.start_s}&end=${c.end_s}`
    + '&autoplay=1&rel=0&playsinline=1&hl=tr&cc_lang_pref=tr';
  $('radar').classList.add('hidden');
  $('player').innerHTML = `<iframe src="${src}" title="${escapeHtml(c.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  $('player').classList.remove('hidden');

  $('r-id').textContent = c.clip_id;
  $('r-layer').textContent = decisionPath(r).label;
  $('r-title').textContent = c.title;
  $('r-reason').textContent = r.reason || '';
  $('r-latency').textContent = `${r.latency_ms} ms`;
  $('r-conf').textContent = Number(r.confidence ?? 0).toFixed(2);
  $('r-cost').textContent = `$${(r.usage?.cost_usd ?? 0).toFixed(6)}`;
  $('r-range').textContent = `${fmt(c.start_s)}–${fmt(c.end_s)}`;
  $('r-channel').textContent = c.channel || 'YouTube';
  $('r-srctitle').textContent = c.source_title || c.source_url;
  $('r-src').href = `${c.source_url}&t=${c.start_s}s`;
  $('r-transcript').textContent = c.transcript;
  showPipeline(r);
  for (const li of $('cat-list').children) li.classList.toggle('current', li.dataset.id === c.clip_id);

  $('idle-cap').classList.add('hidden');
  const cap = $('result');
  cap.classList.remove('hidden');
  cap.style.animation = 'none';
  void cap.offsetWidth; // restart the settle animation
  cap.style.animation = '';
}

async function ask(q) {
  setWaiting(true, 'Katalog taranıyor…');
  const started = performance.now();
  const r = await decide(q);
  const left = MIN_WAIT_MS - (performance.now() - started);
  if (left > 0) await new Promise((res) => setTimeout(res, left));
  $('go').disabled = false;
  if (!r?.clip) return setWaiting(false, 'Bir şeyler ters gitti. Tekrar dene.');
  play(r);
}

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  ask($('q').value);
});
$('q').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('ask').requestSubmit();
  }
});
$('chips').addEventListener('click', (e) => {
  const q = e.target?.dataset?.q;
  if (!q) return;
  $('q').value = q;
  ask(q);
});
$('radar-text').textContent = IDLE_TEXT;
loadCatalog();
