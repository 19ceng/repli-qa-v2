// Browser UI. State lives here only; everything shown comes from catalog.json plus the decision ids.
import { browseList, browseView, clipRange, embedUrl, isEndedMessage, viewModel } from './player.mjs';

const $ = (id) => document.getElementById(id);
const EXAMPLES = [
  'Pilin artısını eksisine bağlarsam ne olur?',
  'Mikrodalgaya çatal koyarsam ne olur?',
  'Kuşlar elektrik telinde neden çarpılmıyor?',
  'Prize çatal sokarsam ne olur?',
];

let catalog = null;
let inflight = null;       // AbortController of the running request (double-submit lock)
let lastQuery = '';
let pendingNext = null;    // safety clip to play after a warning clip ends

function show(state) {
  $('bos').hidden = state !== 'idle';
  $('bekleme').hidden = state !== 'loading';
  $('hata').hidden = state !== 'error';
  $('klip').hidden = state !== 'success';
  $('sonuc').setAttribute('aria-busy', String(state === 'loading'));
  $('gonder').disabled = state === 'loading';
}

function fail(message) {
  $('hata-metin').textContent = message;
  show('error');
}

// Screen-reader announcement only; the visible change is the new title and video.
function announce(message) {
  $('bildirim').textContent = message;
}

function markCurrent(clipId) {
  const select = $('katalog');
  select.value = [...select.options].some((o) => o.value === clipId) ? clipId : '';
}

function play(clip) {
  $('klip-baslik').textContent = clip.title;
  $('oynatici').src = embedUrl(clip, location.origin);
  $('oynatici').title = `Video: ${clip.title}`;
  $('klip-aralik').textContent = clipRange(clip);
  $('kaynak').href = clip.source_url;
  $('kaynak').textContent = `Kaynak: ${clip.channel}, “${clip.source_title}”`;
  $('transkript').textContent = clip.transcript;
  markCurrent(clip.clip_id);
}

function present(vm) {
  play(vm.clip);
  $('uyari-bandi').hidden = !vm.isWarning;
  $('yedek-bandi').hidden = !vm.isFallback;
  $('gerekce').textContent = vm.reason || '-';
  $('katman').textContent = vm.layer;
  $('guven').textContent = vm.confidence;
  $('sure').textContent = vm.latency;
  pendingNext = vm.next;
  $('sonraki').hidden = !vm.next;
  if (vm.next) $('sonraki-baslik').textContent = vm.next.title;
  show('success');
  if (matchMedia('(max-width: 900px)').matches) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('sonuc').scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
}

function playNext() {
  if (!pendingNext) return;
  const next = pendingNext;
  pendingNext = null;
  play(next);
  $('uyari-bandi').hidden = true;
  $('sonraki').hidden = true;
  $('klip-baslik').focus?.();
  announce(`Sıradaki klip: ${next.title}`);
}

async function ask(query) {
  inflight?.abort();
  const controller = new AbortController();
  inflight = controller;
  lastQuery = query;
  show('loading');
  try {
    const res = await fetch('/api/route', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const decision = await res.json();
    if (inflight === controller) present(viewModel(decision, catalog));
  } catch (err) {
    if (err.name === 'AbortError') return;
    fail('Bağlantı kurulamadı, klip seçilemedi. İnternet bağlantını kontrol edip tekrar dene.');
  } finally {
    if (inflight === controller) inflight = null;
  }
}

function validate(value) {
  const message = !value ? 'Önce bir soru yaz.' : value.length > 300 ? 'Soru en fazla 300 karakter olabilir.' : '';
  $('soru-hata').textContent = message;
  $('soru-hata').hidden = !message;
  $('soru').setAttribute('aria-invalid', String(Boolean(message)));
  return !message;
}

function renderCatalog() {
  const select = $('katalog');
  const groups = [['Deneyler', browseList(catalog, 'normal')], ['Uyarı ve güvenlik', browseList(catalog, 'safety')]];
  for (const [label, clips] of groups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const clip of clips) group.append(new Option(`${clip.title} · ${clip.end_s - clip.start_s} sn`, clip.clip_id));
    select.append(group);
  }
  $('katalog-sayi').textContent = String(browseList(catalog, 'all').length);
}

function bind() {
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('soru').value.trim();
    if (!validate(value)) return $('soru').focus();
    if (!catalog) return;
    ask(value);
  });
  $('soru').addEventListener('blur', () => {
    if ($('soru').getAttribute('aria-invalid') === 'true') validate($('soru').value.trim());
  });
  $('tekrar').addEventListener('click', () => (catalog ? ask(lastQuery) : loadCatalog()));
  $('sonrakine-gec').addEventListener('click', playNext);
  $('katalog').addEventListener('change', (e) => {
    if (!e.target.value) return;
    inflight?.abort();
    present(browseView(e.target.value, catalog));
  });

  for (const q of EXAMPLES) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = q;
    b.addEventListener('click', () => {
      $('soru').value = q;
      validate(q);
      if (catalog) ask(q);
    });
    li.append(b);
    $('ornekler').append(li);
  }

  // YouTube iframe API: ask the player to report state, then move on to the safety clip when the warning ends.
  $('oynatici').addEventListener('load', () => {
    $('oynatici').contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
  });
  window.addEventListener('message', (e) => {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    if (isEndedMessage(e.data)) playNext();
  });
}

async function loadCatalog() {
  show('loading');
  try {
    const res = await fetch('/catalog.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    catalog = await res.json();
    renderCatalog();
    show('idle');
  } catch {
    fail('Klip kataloğu yüklenemedi. Tekrar dene ya da sayfayı yenile.');
  }
}

function currentTheme() {
  const set = document.documentElement.dataset.theme;
  if (set) return set;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeButton() {
  const dark = currentTheme() === 'dark';
  $('tema').setAttribute('aria-pressed', String(dark));
  $('tema').setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
}

$('tema').addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('kd-theme', next);
  } catch {}
  syncThemeButton();
});

syncThemeButton();
bind();
loadCatalog();
