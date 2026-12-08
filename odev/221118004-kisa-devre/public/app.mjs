// Browser UI. State lives here only; everything shown comes from catalog.json plus the decision ids.
import { FILTERS, KIND_TAG, PREVIEW_COUNT, browseList, browseView, clipRange, embedUrl, isEndedMessage, viewModel } from './player.mjs';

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
let filter = 'all';
let expanded = false;   // catalog list shows PREVIEW_COUNT cards until "show all"
let toastTimer = 0;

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

function toast(message) {
  const t = $('bildirim');
  t.textContent = message;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}

function markCurrent(clipId) {
  for (const b of document.querySelectorAll('#katalog .clip-card')) {
    if (b.dataset.id === clipId) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }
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
  toast(`Sıradaki klip: ${next.title}`);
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

function renderFilters() {
  const box = $('filtre');
  box.replaceChildren();
  for (const [key, label] of Object.entries(FILTERS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.filter = key;
    b.textContent = label;
    b.setAttribute('aria-pressed', String(key === filter));
    b.addEventListener('click', () => {
      filter = key;
      expanded = false;
      renderFilters();
      renderCatalog();
      box.querySelector(`[data-filter="${key}"]`).focus();
    });
    box.append(b);
  }
}

function renderCatalog() {
  const list = $('katalog');
  const clips = browseList(catalog, filter);
  const current = list.querySelector('[aria-current="true"]')?.dataset.id;
  const visible = expanded ? clips : clips.slice(0, PREVIEW_COUNT);
  list.replaceChildren();
  for (const clip of visible) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'clip-card';
    b.dataset.id = clip.clip_id;
    if (clip.clip_id === current) b.setAttribute('aria-current', 'true');
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = clip.title;
    const m = document.createElement('span');
    m.className = 'm';
    if (KIND_TAG[clip.kind]) {
      const tag = document.createElement('span');
      tag.className = `tag ${clip.kind === 'uyari' ? 'tag-warn' : 'tag-ok'}`;
      tag.textContent = KIND_TAG[clip.kind];
      m.append(tag);
    }
    m.append(clip.channel);
    const d = document.createElement('span');
    d.className = 'd num';
    d.textContent = `${clip.end_s - clip.start_s} sn`;
    b.append(t, m, d);
    b.addEventListener('click', () => {
      inflight?.abort();
      present(browseView(clip.clip_id, catalog));
    });
    li.append(b);
    list.append(li);
  }
  $('katalog-sayi').textContent = String(clips.length);
  $('tumu').hidden = visible.length === clips.length;
  $('tumu').textContent = `Tümünü göster (${clips.length})`;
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
  $('tumu').addEventListener('click', () => {
    const first = browseList(catalog, filter)[PREVIEW_COUNT]?.clip_id;
    expanded = true;
    renderCatalog();
    // Keyboard users continue from the first newly shown card.
    document.querySelector(`#katalog [data-id="${first}"]`)?.focus();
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
    renderFilters();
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
