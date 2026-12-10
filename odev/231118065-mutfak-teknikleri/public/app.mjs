const byId = id => document.getElementById(id);
const form = byId('question-form');
const question = byId('question');
const submit = byId('choose-button');
const placeholder = byId('placeholder');
const waiting = byId('waiting');
const media = byId('media');
const status = byId('status');
const result = byId('result');
const playButton = byId('play-clip');
const sourceLink = byId('source-link');
const layerLabels = { keyword: 'Anahtar kelime', llm: 'Gemini', fallback: 'Yedek kural' };

let catalog;
let youtubeAPI;
let player;
let playbackTimer;
let activeRequest = 0;

async function loadCatalog() {
  if (!catalog) {
    const response = await fetch('/api/catalog');
    if (!response.ok) {
      throw new Error('Katalog yüklenemedi.');
    }
    catalog = new Map((await response.json()).map(clip => [clip.clip_id, clip]));
  }
  return catalog;
}

function loadYouTubeAPI() {
  youtubeAPI ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.addEventListener('error', () => reject(new Error('YouTube oynatıcı yüklenemedi.')), { once: true });
    document.head.append(script);
  });
  return youtubeAPI;
}

function resetPlayer() {
  clearInterval(playbackTimer);
  player?.destroy();
  player = undefined;
  media.replaceChildren();
  playButton.hidden = true;
  playButton.onclick = null;
}

function playFallback(clip) {
  const video = document.createElement('video');
  video.src = clip.source_url;
  video.controls = true;
  video.muted = true;
  video.playsInline = true;
  video.addEventListener('loadedmetadata', () => { video.currentTime = clip.start_s; }, { once: true });
  video.addEventListener('timeupdate', () => {
    if (video.currentTime >= clip.end_s) {
      video.pause();
    }
  });
  media.append(video);
  void video.play().catch(() => {});
}

function playYouTube(clip, requestId) {
  const iframe = document.createElement('iframe');
  const source = new URL(clip.source_url);
  const params = new URLSearchParams({
    start: clip.start_s,
    end: clip.end_s,
    autoplay: '1',
    mute: '1',
    playsinline: '1',
    enablejsapi: '1',
    origin: location.origin,
    rel: '0'
  });
  iframe.src = `https://www.youtube.com/embed/${source.searchParams.get('v')}?${params}`;
  iframe.title = clip.title;
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
  iframe.allowFullscreen = true;
  media.append(iframe);

  loadYouTubeAPI().then(YT => {
    if (requestId !== activeRequest || !iframe.isConnected) {
      return;
    }
    player = new YT.Player(iframe, {
      events: {
        onReady: ({ target }) => {
          target.mute();
          target.playVideo();
          playButton.onclick = () => {
            target.seekTo(clip.start_s, true);
            target.unMute();
            target.playVideo();
          };
        },
        onStateChange: ({ data, target }) => {
          clearInterval(playbackTimer);
          if (data === YT.PlayerState.PLAYING) {
            playbackTimer = setInterval(() => {
              if (target.getCurrentTime() >= clip.end_s) {
                target.pauseVideo();
                clearInterval(playbackTimer);
              }
            }, 125);
          }
        },
        onAutoplayBlocked: () => { playButton.hidden = false; },
        onError: () => { status.textContent = 'Klip açılmadı. Kaynak bağlantısından videoyu açabilirsin.'; }
      }
    });
  }).catch(() => {});
}

function showDecision(clip, decision, requestId) {
  byId('clip-title').textContent = clip.title;
  byId('clip-credit').textContent = clip.credit;
  byId('reason').textContent = decision.reason;
  byId('layer').textContent = `${layerLabels[decision.layer]} (${decision.layer})`;
  byId('latency').textContent = `${decision.latency_ms} ms`;
  const link = new URL(clip.source_url, location.origin);
  if (clip.clip_id !== 'FALLBACK') {
    link.searchParams.set('t', String(clip.start_s));
  }
  sourceLink.href = link.href;
  result.hidden = false;
  status.textContent = `${clip.title}. ${layerLabels[decision.layer]}.`;
  if (clip.clip_id === 'FALLBACK') {
    playFallback(clip);
  } else {
    playYouTube(clip, requestId);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const requestId = ++activeRequest;
  const startedAt = performance.now();
  resetPlayer();
  submit.disabled = true;
  placeholder.hidden = true;
  result.hidden = true;
  waiting.hidden = false;
  status.classList.add('sr-only');
  status.textContent = 'Klip seçiliyor.';
  try {
    const [clips, response] = await Promise.all([
      loadCatalog(),
      fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: question.value }),
        signal: AbortSignal.timeout(4500)
      })
    ]);
    if (!response.ok) {
      throw new Error('Karar alınamadı.');
    }
    const decision = await response.json();
    const clip = clips.get(decision.clip_id);
    if (!clip) {
      throw new Error('Geçersiz klip.');
    }
    const minWait = Math.max(0, 320 - (performance.now() - startedAt));
    await new Promise(resolve => setTimeout(resolve, minWait));
    if (requestId === activeRequest) {
      showDecision(clip, decision, requestId);
    }
  } catch {
    if (requestId === activeRequest) {
      const clip = catalog?.get('FALLBACK');
      if (clip) {
        showDecision(clip, {
          reason: 'Karar servisine şu anda ulaşılamıyor.',
          layer: 'fallback',
          latency_ms: Math.round(performance.now() - startedAt)
        }, requestId);
      } else {
        placeholder.hidden = false;
        status.classList.remove('sr-only');
        status.textContent = 'Katalog yüklenemedi. Bir kez daha dene.';
      }
    }
  } finally {
    if (requestId === activeRequest) {
      waiting.hidden = true;
      submit.disabled = false;
    }
  }
});

for (const button of document.querySelectorAll('.examples .example')) {
  button.addEventListener('click', () => {
    question.value = button.textContent.trim();
    form.requestSubmit();
  });
}
byId('try-clip').addEventListener('click', () => {
  question.value = 'Havuç jülyen nasıl kesilir?';
  form.requestSubmit();
});
