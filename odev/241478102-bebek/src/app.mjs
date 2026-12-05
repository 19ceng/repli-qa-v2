import { decide } from './router.mjs';
import { createDoctorAnimation } from './doctor.mjs?v=2';

const find = selector => document.querySelector(selector);
const audio = find('audio');
const query = find('#query');
const samples = find('#examples');
const load = async path => {
  const response = await fetch(path).catch(() => null);
  return response?.ok ? response.json().catch(() => []) : [];
};
const [catalogue, groups] = await Promise.all([load('./catalog.json'), load('./questions.json')]);
const isStatic = document.body.dataset.routing === 'local';
const clips = new Map(catalogue.map(clip => [clip.clip_id, clip]));
const total = groups.reduce((count, group) => count + group.questions.length, 0);
const search = find('#bank-search');
let answerDoctor;

function renderQuestions() {
  const filter = search.value.trim().toLocaleLowerCase('tr-TR');
  samples.replaceChildren(new Option('Soru seç', ''));
  let visible = 0;
  for (const group of groups) {
    const matches = group.questions.filter(({ text }) => text.toLocaleLowerCase('tr-TR').includes(filter));
    if (!matches.length) continue;
    const options = document.createElement('optgroup');
    options.label = group.title;
    for (const { id, text } of matches) {
      options.append(new Option(clips.has(id) ? text : text + ' · hazır klip bekliyor', text));
    }
    samples.append(options);
    visible += matches.length;
  }
  find('#bank-count').textContent = total
    ? visible + ' / ' + total + ' soru'
    : 'Soru rehberi yüklenemedi.';
}
search.addEventListener('input', renderQuestions);
renderQuestions();
if (!clips.has('FALLBACK')) find('#error').textContent = 'Hazır kayıt kataloğu yüklenemedi.';
samples.onchange = () => {
  if (!samples.value) return;
  query.value = samples.value;
  query.focus();
};
audio.addEventListener('playing', () => answerDoctor?.setSpeaking(true));
for (const event of ['pause', 'waiting', 'ended', 'error']) {
  audio.addEventListener(event, () => answerDoctor?.setSpeaking(false));
}

function screen(id) {
  for (const el of document.querySelectorAll('main > section')) el.hidden = el.id !== id;
}

find('form').onsubmit = async event => {
  event.preventDefault();
  if (!clips.has('FALLBACK')) return;
  screen('thinking');
  const doctor = createDoctorAnimation(find('#thinking-doctor'), 'thinking');
  let decision;
  try {
    const [reply] = await Promise.all([
      isStatic ? decide(query.value, catalogue) : fetch('./api/decide', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: query.value }) }),
      new Promise(resolve => setTimeout(resolve, 900)),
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
  answerDoctor?.dispose();
  answerDoctor = createDoctorAnimation(find('#answer-doctor'), 'answer');
  find('#title').focus();
  try {
    await audio.play();
  } catch {
    status.textContent = 'Tarayıcı otomatik oynatmayı engelledi. Kaydı oynatıcıdan başlatabilirsin.';
  }
};

find('#back').onclick = () => {
  audio.pause();
  answerDoctor?.dispose();
  answerDoctor = undefined;
  screen('question');
  query.focus();
};
