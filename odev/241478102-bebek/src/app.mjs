import { decide } from './router.mjs';
import { createDoctorAnimation } from './doctor.mjs';

const find = selector => document.querySelector(selector);
const audio = find('audio');
const query = find('#query');
const samples = find('#examples');
const response = await fetch('./catalog.json');
const catalogue = response.ok ? await response.json() : [];
const isStatic = document.body.dataset.routing === 'local';
const clips = new Map(catalogue.map(clip => [clip.clip_id, clip]));
for (const clip of catalogue.filter(item => item.clip_id !== 'FALLBACK')) {
  samples.add(new Option(clip.title, clip.title));
}
if (!clips.has('FALLBACK')) find('#error').textContent = 'Hazır kayıt kataloğu yüklenemedi.';
samples.onchange = () => { query.value = samples.value; query.focus(); };

function screen(id) {
  for (const el of document.querySelectorAll('main > section')) el.hidden = el.id !== id;
}

find('form').onsubmit = async event => {
  event.preventDefault();
  if (!clips.has('FALLBACK')) return;
  screen('thinking');
  const doctor = createDoctorAnimation(find('canvas'), 'thinking');
  let decision;
  try {
    const [reply] = await Promise.all([
      isStatic ? decide(query.value, catalogue) : fetch('./api/decide', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: query.value }) }),
      new Promise(resolve => setTimeout(resolve, 450)),
    ]);
    if (!isStatic && !reply.ok) throw new Error('API failed');
    decision = isStatic ? reply : await reply.json();
  } catch {
    decision = { clip_id: 'FALLBACK', reason: 'Karar servisine ulaşılamadı.', layer: 'fallback', latency_ms: null };
  } finally {
    doctor.dispose();
  }

  const clip = clips.get(decision.clip_id) ?? clips.get('FALLBACK');
  find('#title').textContent = clip.title;
  find('#source').href = clip.source_url;
  find('#transcript').textContent = clip.transcript;
  find('#decision').textContent = 'Neden bu klip? ' + decision.reason + ' · ' + decision.layer +
    (decision.latency_ms === null ? '' : ' · ' + decision.latency_ms + ' ms');
  const status = find('#playback');
  status.textContent = '';
  audio.src = clip.audio_url + '#t=' + clip.start_s + ',' + clip.end_s;
  audio.ontimeupdate = () => { if (audio.currentTime >= clip.end_s) audio.pause(); };
  screen('answer');
  find('#title').focus();
  try {
    await audio.play();
  } catch {
    status.textContent = 'Tarayıcı otomatik oynatmayı engelledi. Kaydı oynatıcıdan başlatabilirsin.';
  }
};

find('#back').onclick = () => {
  audio.pause();
  screen('question');
  query.focus();
};
