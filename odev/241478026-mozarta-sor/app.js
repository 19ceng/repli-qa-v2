const $ = id => document.getElementById(id);
const form = $('ask-form');
const question = $('question');
const button = $('ask-button');
const player = $('real-audio');
const moods = {
  calm: 'Sakinleşmek ve biraz nefes almak istiyorum.',
  focus: 'Ders çalışırken odaklanmak istiyorum.',
  joy: 'Neşeye ve enerjiye ihtiyacım var.',
  romantic: 'Romantik ve duygulu bir şey dinlemek istiyorum.',
  sad: 'Biraz hüzünlüyüm; bu hisse eşlik edecek bir parça istiyorum.',
  hope: 'Yeni bir başlangıç için umut ve ilham arıyorum.'
};
const categoryLabels = { calm: 'Sakin', focus: 'Odak', joy: 'Neşe', romantic: 'Romantik', sad: 'Hüzün', hope: 'Umut', fallback: 'Güvenli seçim' };
let clips = [];
let fallbackClipId = '';
let currentClip = null;
let lastQuery = '';
let lastMood = '';
let busyTimer = null;
let tick = null;
let waiting = false;
let playing = false;
let recentIds = [];

const wave = $('wave');
for (let i = 0; i < 31; i++) {
  const bar = document.createElement('i');
  bar.style.setProperty('--h', `${12 + Math.round(Math.abs(Math.sin(i * 2.17) * 43))}px`);
  bar.style.setProperty('--d', `${(i % 7) * -0.11}s`);
  wave.append(bar);
}

function formatTime(value) {
  const seconds = Math.max(0, Math.floor(value || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function clipDuration() {
  if (!currentClip) return 0;
  const sourceDuration = Number.isFinite(player.duration) ? player.duration : currentClip.end_s;
  return Math.max(0, Math.min(currentClip.end_s, sourceDuration) - currentClip.start_s);
}

function setProgress(value) {
  $('progress').value = String(Math.round(value * 1000));
  $('progress').style.setProperty('--played', `${value * 100}%`);
}

function updateProgress() {
  if (!currentClip || !clipDuration()) return;
  const start = currentClip.start_s;
  const end = Math.min(currentClip.end_s, Number.isFinite(player.duration) ? player.duration : currentClip.end_s);
  if (player.currentTime >= end) {
    player.pause();
    player.currentTime = start;
  }
  const elapsed = Math.max(0, player.currentTime - start);
  setProgress(Math.min(1, elapsed / (end - start)));
  $('current-time').textContent = formatTime(elapsed);
  $('duration').textContent = formatTime(end - start);
}

function setPlayState(on) {
  playing = on;
  $('play').textContent = on ? 'Ⅱ' : '▶';
  $('play').setAttribute('aria-label', on ? 'Müziği duraklat' : 'Müziği oynat');
  $('track-view').classList.toggle('playing', on);
  clearInterval(tick);
  if (on) tick = setInterval(updateProgress, 200);
}

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  setTimeout(() => element.classList.remove('show'), 3000);
}

function startClip(clip, seekSeconds = 0) {
  currentClip = clip;
  player.pause();
  player.src = `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(clip.file)}`;
  player.volume = Number($('volume').value) / 100;
  setPlayState(false);
  const startAt = clip.start_s + Math.min(seekSeconds, Math.max(0, clip.end_s - clip.start_s - 1));
  const begin = () => {
    player.currentTime = startAt;
    player.play().then(() => setPlayState(true)).catch(error => {
      setPlayState(false);
      if (error.name === 'NotAllowedError') toast('Tarayıcı sesi engelledi. Oynat düğmesine bas.');
      else if (error.name !== 'AbortError') toast('Kayıt yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.');
    });
  };
  player.addEventListener('loadedmetadata', begin, { once: true });
  player.load();
}

function showClip(clip, route = null, query = '') {
  currentClip = clip;
  $('answer-empty').style.display = 'none';
  $('busy').classList.remove('visible');
  $('track-view').classList.add('visible');
  $('answer-title').textContent = query ? 'Sana bir öneri' : 'Bu parça sana gelsin';
  $('track-title').textContent = clip.title;
  $('track-composer').textContent = `${clip.composer} · ${clip.performer}`;
  $('track-mood').textContent = clip.tags.filter(tag => categoryLabels[tag]).map(tag => categoryLabels[tag]).join(' · ');
  $('track-reason').textContent = route?.reason || clip.reason;
  $('track-transcript').textContent = `Alıntı ${clip.start_s}–${clip.end_s}. sn · ${clip.transcript}`;
  const usage = route?.usage || {};
  const tokenCount = Number.isFinite(usage.prompt_tokens) && Number.isFinite(usage.completion_tokens)
    ? `${usage.prompt_tokens + usage.completion_tokens} token` : 'token ölçümü yok';
  const cost = Number.isFinite(usage.cost_usd) ? `$${usage.cost_usd.toFixed(6)}` : 'maliyet ölçümü yok';
  const layer = route ? `Katman: ${route.layer} · ${route.latency_ms} ms · ${tokenCount} · ${cost}` : 'Katalogdan el ile seçildi';
  $('route-meta').textContent = layer;
  $('duration').textContent = formatTime(clip.end_s - clip.start_s);
  $('current-time').textContent = '0:00';
  setProgress(0);
  const link = $('source-link');
  link.href = clip.source_url;
  link.textContent = `${clip.performer} · ${clip.license} · kaynak`;
  link.title = 'Kaynak kaydı ve lisans bilgisi';
  startClip(clip);
}

function addRecent(category, clipId) {
  if (!category || category === 'fallback') return;
  recentIds = [...recentIds.filter(id => id !== clipId), clipId].slice(-19);
}

function localFallback(reason) {
  const clip = clips.find(item => item.clip_id === fallbackClipId);
  return {
    clip_id: fallbackClipId, category: 'fallback', confidence: 1, reason,
    fallback: true, layer: 'fallback', latency_ms: 0,
    usage: { prompt_tokens: 0, completion_tokens: 0, cost_usd: 0 }, clip
  };
}

async function ask(rawText, mood = '') {
  const cleaned = (rawText || '').trim();
  if (!mood && !cleaned) { question.focus(); toast('Bir ruh hâli seç ya da aklındakini yaz.'); return; }
  lastQuery = cleaned || moods[mood] || '';
  lastMood = mood;
  button.disabled = true;
  button.textContent = 'Mozart düşünüyor…';
  $('answer-empty').style.display = 'none';
  $('track-view').classList.remove('visible');
  $('busy').classList.add('visible');
  player.pause();
  setPlayState(false);
  const waitAudio = $('waiting-audio');
  waitAudio.currentTime = 0;
  waitAudio.play().then(() => { waiting = true; }).catch(() => {});
  $('busy-copy').textContent = ['Nota defterine bakıyor…', 'Sana uygun bir yorum seçiyor…', 'Katalogdan bir alıntı arıyor…'][Math.floor(Math.random() * 3)];
  clearTimeout(busyTimer);
  let route;
  try {
    const response = await fetch('/api/recommend', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: cleaned || moods[mood], mood,
        recent_ids: recentIds
      })
    });
    if (!response.ok) throw new Error('recommendation unavailable');
    route = await response.json();
  } catch {
    route = localFallback('Öneri sunucusuna erişilemedi; katalogdaki güvenli yedek seçildi.');
  } finally {
    waitAudio.pause();
    waitAudio.currentTime = 0;
    waiting = false;
    button.disabled = false;
    button.innerHTML = '♫ &nbsp; Mozart, seç bakalım';
  }
  const clip = clips.find(item => item.clip_id === route.clip_id) || clips.find(item => item.clip_id === fallbackClipId);
  if (!clip) { toast('Katalog yüklenemedi. Sayfayı yenileyip tekrar dene.'); return; }
  addRecent(route.category, clip.clip_id);
  showClip(clip, route, cleaned);
}

form.addEventListener('submit', event => { event.preventDefault(); ask(question.value); });
question.addEventListener('input', () => { $('char-count').textContent = `${question.value.length} / 240`; });
document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
  const mood = chip.dataset.mood;
  question.value = moods[mood];
  $('char-count').textContent = `${question.value.length} / 240`;
  ask(question.value, mood);
}));
$('play').addEventListener('click', () => {
  if (!currentClip) return;
  if (playing) player.pause();
  else if (player.src) player.play().then(() => setPlayState(true)).catch(() => toast('Oynatmak için tekrar düğmeye bas.'));
  else startClip(currentClip);
});
player.addEventListener('play', () => setPlayState(true));
player.addEventListener('pause', () => setPlayState(false));
player.addEventListener('timeupdate', updateProgress);
player.addEventListener('loadedmetadata', updateProgress);
player.addEventListener('ended', () => { setPlayState(false); updateProgress(); });
player.addEventListener('error', () => toast('Kayıt yüklenemedi. Kaynak bağlantısını veya interneti kontrol et.'));
$('progress').addEventListener('input', event => {
  const duration = clipDuration();
  if (!duration) return;
  const elapsed = Number(event.target.value) / 1000 * duration;
  setProgress(elapsed / duration);
  $('current-time').textContent = formatTime(elapsed);
});
$('progress').addEventListener('change', event => {
  if (!currentClip || !clipDuration()) return;
  startClip(currentClip, Number(event.target.value) / 1000 * (currentClip.end_s - currentClip.start_s));
});
$('volume').addEventListener('input', event => { player.volume = Number(event.target.value) / 100; });
$('ask-again').addEventListener('click', () => ask(lastQuery, lastMood));

async function init() {
  try {
    const response = await fetch('catalog.json');
    const data = await response.json();
    clips = data.clips;
    fallbackClipId = data.fallback_clip_id;
    $('library-count').textContent = `${clips.length} katalog alıntısı`;
    const tracks = $('tracks');
    for (const clip of clips) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'track-card';
      const icon = document.createElement('span');
      icon.className = 'mini-art';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = clip.tags.includes('fallback') ? '♩' : clip.tags.includes('joy') ? '❋' : clip.tags.includes('sad') ? '☽' : '♫';
      const details = document.createElement('span');
      const title = document.createElement('h3');
      title.textContent = clip.title;
      const subtitle = document.createElement('p');
      subtitle.textContent = `${clip.composer} · ${clip.start_s}–${clip.end_s} sn`;
      details.append(title, subtitle);
      const mark = document.createElement('span');
      mark.className = 'go';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '♫';
      card.append(icon, details, mark);
      card.addEventListener('click', () => {
        showClip(clip);
        $('answer-title').textContent = 'Koleksiyondan seçtin';
        document.querySelector('.workbench').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      tracks.append(card);
    }
  } catch {
    toast('Müzik kataloğu yüklenemedi. Sayfayı Node sunucusu üzerinden aç.');
  }
}

document.addEventListener('visibilitychange', () => { if (document.hidden && playing) player.pause(); });
init();
