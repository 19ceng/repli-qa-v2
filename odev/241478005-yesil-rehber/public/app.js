import { selectClip } from './catalog-selection.js';
import { mountPlayer } from './player.js';

const byId = (id) => document.getElementById(id);
const form = byId('question-form');
const question = byId('question');
const submit = form.querySelector('button[type="submit"]');
const resultPanel = byId('result');
const waiting = byId('waiting');
const requestError = byId('request-error');
const playbackError = byId('playback-error');
const clipTitle = byId('clip-title');
const source = byId('source');
const locale = new Intl.NumberFormat('tr-TR');
const reasons = new Map(Object.entries({
  keyword_match: 'Sorudaki bakım terimleri bu kliple eşleşti.',
  llm_match: 'Katalogdaki adaylar arasında soruya en uygun bölüm seçildi.',
  invalid_input: 'Bir bitki veya bakım konusu belirterek tekrar sorabilirsiniz.',
  unsafe_input: 'Bakım sorusuna uygun bir seçim yapılamadı.',
  no_match: 'Katalogda bu soruya uygun bir bölüm bulunamadı.',
  low_confidence: 'Uygun klip yeterli güvenle belirlenemedi.',
  timeout: 'Seçim süresinde tamamlanamadı.',
  invalid_decision: 'Katalogdaki bir klip doğrulanamadı.',
  provider_error: 'Klip seçme hizmetine şu anda ulaşılamıyor.',
}));
const layers = new Map([['keyword', 'Anahtar kelime'], ['llm', 'Gemini Flash'], ['fallback', 'Fallback']]);

let destroyPlayer;
let busy = false;
let library;

async function loadLibrary() {
  if (library) return library;
  const responses = await Promise.all(['/catalog.json', '/credits.json'].map((path) => fetch(path)));
  if (responses.some((response) => !response.ok)) throw new Error('Katalog yüklenemedi.');
  library = await Promise.all(responses.map((response) => response.json()));
  return library;
}

for (const example of document.querySelectorAll('[data-question]')) {
  example.addEventListener('click', () => {
    question.value = example.dataset.question;
    question.focus();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  submit.disabled = true;
  waiting.hidden = false;
  form.setAttribute('aria-busy', 'true');
  requestError.hidden = true;
  playbackError.hidden = true;
  resultPanel.hidden = true;
  destroyPlayer?.();
  destroyPlayer = undefined;

  try {
    const [[clips, credits], response] = await Promise.all([loadLibrary(), fetch('/api/decision', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question.value }), signal: AbortSignal.timeout(10000),
    })]);
    if (!response.ok) throw new Error('Karar alınamadı.');
    const decision = await response.json();
    const clip = selectClip(decision, clips);
    if (!clip) throw new Error('Katalogda fallback kaydı yok.');
    const rejected = clip.clip_id !== decision.clip_id;
    clipTitle.textContent = clip.title;
    const credit = credits[clip.clip_id];
    source.href = credit?.source ?? clip.source_url;
    byId('credit').hidden = !credit;
    if (credit) {
      byId('credit-author').textContent = `${credit.author} ·`;
      byId('credit-license').textContent = credit.license;
      byId('credit-license').href = credit.licenseUrl;
    }
    byId('reason').textContent = reasons.get(rejected ? 'invalid_decision' : decision.reason) ?? 'Katalog klibi seçildi.';
    byId('layer').textContent = layers.get(rejected ? 'fallback' : decision.layer) ?? '—';
    byId('latency').textContent = Number.isFinite(decision.latency_ms) ? `${locale.format(decision.latency_ms)} ms` : '—';
    byId('fallback').textContent = clip.clip_id === 'fallback' ? 'Evet' : 'Hayır';
    resultPanel.hidden = false;
    destroyPlayer = mountPlayer(byId('player'), clip, () => {
      playbackError.textContent = 'Video oynatılamadı. Orijinal kaynak bağlantısını açabilir veya tekrar deneyebilirsiniz.';
      playbackError.hidden = false;
    });
    clipTitle.focus();
  } catch {
    resultPanel.hidden = true;
    requestError.textContent = 'Katalog veya karar hizmeti yüklenemedi. Lütfen tekrar deneyin.';
    requestError.hidden = false;
  } finally {
    busy = false;
    submit.disabled = false;
    waiting.hidden = true;
    form.removeAttribute('aria-busy');
  }
});
