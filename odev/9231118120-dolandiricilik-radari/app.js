// Browser side: ask /api/decide, show the radar while it decides, then play the chosen
// catalog clip at exactly [start_s, end_s]. The browser never holds an API key.
const $ = (id) => document.getElementById(id);
const MIN_WAIT_MS = 900; // keep the waiting loop visible long enough to read
const CLIENT_TIMEOUT_MS = 6000;

let catalog = null;

async function loadCatalog() {
  try {
    catalog = await (await fetch('catalog.json')).json();
    $('cat-count').textContent = catalog.clips.length - 1;
    $('pill-count').textContent = catalog.clips.length - 1;
    $('cat-list').innerHTML = catalog.clips
      .map((c) => `<li><code>${c.clip_id}</code>${escapeHtml(c.title)} <small>· ${escapeHtml(c.channel || '')} · ${c.end_s - c.start_s} sn</small></li>`)
      .join('');
  } catch {
    $('cat-count').textContent = '?';
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

// Light up the decision pipeline: which layer decided, which ones the question passed through.
const GUARD_REASON = /^(Boş|Girdi \d+|Prompt injection|Kötüye kullanım)/;
function showPipeline(r) {
  let active = [];
  let passed = [];
  if (r && r.layer === 'keyword') { passed = ['guard']; active = ['keyword']; }
  else if (r && r.layer === 'llm') { passed = ['guard', 'keyword']; active = ['llm']; }
  else if (r && GUARD_REASON.test(r.reason || '')) { active = ['guard', 'fallback']; }
  else if (r) { passed = ['guard', 'keyword', 'llm']; active = ['fallback']; }
  for (const li of document.querySelectorAll('#pipeline li')) {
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
    return clientFallback(`Sunucuya ulaşılamadı (${e.name === 'AbortError' ? 'zaman aşımı' : e.message}), güvenli klip`, Math.round(performance.now() - t0));
  } finally {
    clearTimeout(timer);
  }
}

function videoId(url) {
  return new URL(url).searchParams.get('v');
}

function play(r) {
  const c = r.clip;
  const src = `https://www.youtube.com/embed/${videoId(c.source_url)}?start=${c.start_s}&end=${c.end_s}&autoplay=1&rel=0&playsinline=1&hl=tr&cc_lang_pref=tr`;
  $('radar').classList.add('hidden');
  $('player').innerHTML = `<iframe src="${src}" title="${escapeHtml(c.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  $('player').classList.remove('hidden');

  $('r-title').textContent = c.title;
  const badge = $('r-layer');
  badge.className = `badge ${r.layer}`;
  badge.textContent = r.layer;
  $('r-latency').textContent = `${r.latency_ms} ms`;
  $('r-conf').textContent = Number(r.confidence ?? 0).toFixed(2);
  const cost = r.usage?.cost_usd ?? 0;
  $('r-cost').textContent = `$${cost.toFixed(6)}`;
  $('r-reason').textContent = r.reason || '';
  $('r-src').href = `${c.source_url}&t=${c.start_s}s`;
  $('r-channel').textContent = c.channel || 'YouTube';
  $('r-srctitle').textContent = c.source_title || c.source_url;
  $('r-range').textContent = `${fmt(c.start_s)}–${fmt(c.end_s)} · ${c.end_s - c.start_s} sn`;
  showPipeline(r);
  $('r-transcript').textContent = c.transcript;
  $('result').classList.remove('hidden');
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function ask(q) {
  $('result').classList.add('hidden');
  setWaiting(true, 'Radar taranıyor… katalogdaki klipler arasından seçim yapılıyor');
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

loadCatalog();
