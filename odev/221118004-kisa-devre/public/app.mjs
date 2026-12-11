// Browser UI. State lives here only; everything shown comes from catalog.json plus the decision ids.
import { browseList, browseView, clipRange, embedUrl, isEndedMessage, viewModel } from './player.mjs';

const $ = (id) => document.getElementById(id);
const EXAMPLES = [
  'Pilin artısını eksisine bağlarsam ne olur?',
  'Mikrodalgaya çatal koyarsam ne olur?',
  'Kuşlar elektrik telinde neden çarpılmıyor?',
  'Prize çatal sokarsam ne olur?',
];
const PICK_PLACEHOLDER = 'Deney seç';

let catalog = null;
let inflight = null;       // AbortController of the running request (double-submit lock)
let lastQuery = '';
let pendingNext = null;    // safety clip to play after a warning clip ends
let currentId = null;      // clip on screen, mirrored in the catalog dropdown

// The waiting clip lives in one frame shared by idle and loading, so going idle -> loading never reloads it.
// The frame shows even before the catalog arrives, so its 16:9 box never pushes the page down later.
function setWaitClip(active) {
  const frame = $('bekleme-oynatici');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wanted = active && catalog ? embedUrl(catalog.wait_clip, location.origin, { mute: true, autoplay: !calm }) : 'about:blank';
  $('bekleme-kare').hidden = !active;
  if (!active) setWaitPaused(false);
  if (frame.getAttribute('src') !== wanted) frame.src = wanted;
}

function waitCommand(func, args = []) {
  $('bekleme-oynatici').contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
}

function setWaitPaused(paused) {
  const btn = $('bekleme-durdur');
  btn.setAttribute('aria-pressed', String(paused));
  btn.textContent = paused ? 'Klibi oynat' : 'Klibi durdur';
}

function show(state) {
  setWaitClip(state === 'idle' || state === 'loading');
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

function play(clip) {
  $('klip-baslik').textContent = clip.title;
  $('oynatici').src = embedUrl(clip, location.origin);
  $('oynatici').title = `Video: ${clip.title}`;
  $('klip-aralik').textContent = clipRange(clip);
  $('kaynak').href = clip.source_url;
  $('kaynak').textContent = `${clip.channel}: “${clip.source_title}”`;
  currentId = clip.clip_id;
  syncPicker();
}

function present(vm) {
  play(vm.clip);
  $('uyari-bandi').hidden = !vm.isWarning;
  $('yedek-bandi').hidden = !vm.isFallback;
  $('gerekce').textContent = vm.reason || '-';
  $('katman').textContent = vm.layer;
  $('guven').textContent = vm.confidence;
  $('sure').textContent = vm.latency;
  // The latency stays on one line, so "1132 ms" never wraps away from the layer on narrow screens.
  const latency = document.createElement('span');
  latency.className = 'nowrap';
  latency.textContent = vm.latency;
  $('karar-ozet').replaceChildren(`${vm.layer} · `, latency);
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

// The waiting clip ended: count the loop and seek back through the player API (no reload, no history entry).
function loopWaitClip(frame) {
  if (frame.getAttribute('src') === 'about:blank') return;
  frame.setAttribute('data-dongu', String(Number(frame.getAttribute('data-dongu') ?? 0) + 1));
  if ($('bekleme-durdur').getAttribute('aria-pressed') === 'true') return;
  waitCommand('seekTo', [catalog.wait_clip.start_s, true]);
  waitCommand('playVideo');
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
    fail('Bağlantı kurulamadı, klip seçilemedi.');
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

// The question field grows with long questions instead of hiding them.
function autosize() {
  const field = $('soru');
  field.style.height = 'auto';
  field.style.height = `${field.scrollHeight}px`;
}

/* ---------- Catalog dropdown (ARIA listbox with aria-activedescendant) ---------- */

const options = () => [...$('katalog').querySelectorAll('[role="option"]')];

function setActive(option) {
  for (const o of options()) o.classList.toggle('active', o === option);
  if (!option) return $('katalog').removeAttribute('aria-activedescendant');
  const list = $('katalog');
  list.setAttribute('aria-activedescendant', option.id);
  // Scroll inside the list only; scrollIntoView would also move the page.
  const top = option.offsetTop;
  const bottom = top + option.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top - 6;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 6;
}

// byKeyboard decides whether the focus ring is drawn; a mouse user only needs the highlighted row.
let pickerByKeyboard = false;

function openPicker(byKeyboard) {
  const list = $('katalog');
  pickerByKeyboard = byKeyboard;
  list.hidden = false;
  $('katalog-dugme').setAttribute('aria-expanded', 'true');
  setActive(options().find((o) => o.dataset.id === currentId) ?? options()[0]);
  list.focus({ preventScroll: true, focusVisible: byKeyboard });
}

function closePicker(returnFocus = true) {
  $('katalog').hidden = true;
  $('katalog-dugme').setAttribute('aria-expanded', 'false');
  if (returnFocus) $('katalog-dugme').focus({ preventScroll: true, focusVisible: pickerByKeyboard });
}

function choose(option, byKeyboard) {
  pickerByKeyboard = byKeyboard;
  closePicker();
  inflight?.abort();
  present(browseView(option.dataset.id, catalog));
}

function syncPicker() {
  let label = PICK_PLACEHOLDER;
  for (const o of options()) {
    const selected = o.dataset.id === currentId;
    o.setAttribute('aria-selected', String(selected));
    if (selected) label = o.dataset.title;
  }
  $('katalog-secili').textContent = label;
  $('katalog-dugme').classList.toggle('has-value', label !== PICK_PLACEHOLDER);
}

function renderCatalog() {
  const list = $('katalog');
  const groups = [['Deneyler', browseList(catalog, 'normal')], ['Uyarı ve güvenlik', browseList(catalog, 'safety')]];
  list.replaceChildren();
  for (const [label, clips] of groups) {
    const head = document.createElement('li');
    head.setAttribute('role', 'presentation');
    head.className = 'dd-group';
    head.textContent = label;
    list.append(head);
    for (const clip of clips) {
      const li = document.createElement('li');
      li.id = `secenek-${clip.clip_id}`;
      li.setAttribute('role', 'option');
      li.dataset.id = clip.clip_id;
      li.dataset.title = clip.title;
      const t = document.createElement('span');
      t.textContent = clip.title;
      const d = document.createElement('span');
      d.className = 'dd-meta num';
      d.textContent = `${clip.end_s - clip.start_s} sn`;
      li.append(t, d);
      li.addEventListener('click', () => choose(li, false));
      li.addEventListener('mousemove', () => setActive(li));
      list.append(li);
    }
  }
  $('katalog-sayi').textContent = String(browseList(catalog, 'all').length);
  syncPicker();
}

function bindPicker() {
  const button = $('katalog-dugme');
  const list = $('katalog');
  button.addEventListener('click', (e) => (list.hidden ? openPicker(e.detail === 0) : closePicker()));
  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openPicker(true);
    }
  });
  list.addEventListener('keydown', (e) => {
    const all = options();
    const i = all.findIndex((o) => o.classList.contains('active'));
    const move = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1, PageDown: i + 8, PageUp: i - 8 }[e.key];
    if (move !== undefined) {
      e.preventDefault();
      setActive(all[Math.max(0, Math.min(all.length - 1, move))]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (all[i]) choose(all[i], true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePicker();
    } else if (e.key === 'Tab') {
      closePicker(false);
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!list.hidden && !e.target.closest('.dd')) closePicker(false);
  });
}

/* ---------- Wiring ---------- */

function bind() {
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('soru').value.trim();
    if (!validate(value)) return $('soru').focus();
    if (!catalog) return;
    ask(value);
  });
  $('soru').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('ask').requestSubmit();
    }
  });
  $('soru').addEventListener('input', autosize);
  $('soru').addEventListener('blur', () => {
    if ($('soru').getAttribute('aria-invalid') === 'true') validate($('soru').value.trim());
  });
  $('tekrar').addEventListener('click', () => (catalog ? ask(lastQuery) : loadCatalog()));
  $('sonrakine-gec').addEventListener('click', playNext);

  for (const q of EXAMPLES) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = q;
    b.addEventListener('click', () => {
      $('soru').value = q;
      autosize();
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
  $('bekleme-durdur').addEventListener('click', () => {
    const paused = $('bekleme-durdur').getAttribute('aria-pressed') !== 'true';
    setWaitPaused(paused);
    waitCommand(paused ? 'pauseVideo' : 'playVideo');
  });
  $('bekleme-oynatici').addEventListener('load', () => {
    const frame = $('bekleme-oynatici');
    if (frame.getAttribute('src') === 'about:blank') return;
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
  });
  window.addEventListener('message', (e) => {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    if (!isEndedMessage(e.data)) return;
    const waitFrame = $('bekleme-oynatici');
    if (e.source && e.source === waitFrame.contentWindow) return loopWaitClip(waitFrame);
    playNext();
  });
  bindPicker();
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
    fail('Klip kataloğu yüklenemedi.');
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
