export function youtubeId(source) {
  const url = new URL(source, location.href);
  const isYoutube = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname);
  const candidate = url.hostname === 'youtu.be' ? url.pathname.slice(1)
    : isYoutube && url.pathname === '/watch' ? url.searchParams.get('v')
    : isYoutube && /^\/(embed|shorts)\//.test(url.pathname) ? url.pathname.split('/')[2] : null;
  return /^[A-Za-z0-9_-]{11}$/.test(candidate ?? '') ? candidate : null;
}

function nativePlayer(container, clip, onError) {
  const video = document.createElement('video');
  const events = new AbortController();
  const options = { signal: events.signal };
  const { start_s: start, end_s: end } = clip;
  let boundaryCheck;
  video.controls = true;
  video.playsInline = true;
  video.muted = true;
  video.preload = 'auto';
  video.setAttribute('aria-label', clip.title);

  function stopAtEnd() {
    if (video.currentTime >= end) {
      video.pause();
      if (video.currentTime !== end) video.currentTime = end;
    }
  }

  video.addEventListener('error', onError, options);
  video.addEventListener('loadedmetadata', () => {
    if (!Number.isFinite(video.duration) || end > video.duration + 0.04) {
      onError();
      return;
    }
    video.currentTime = start;
    video.play().catch(() => {});
  }, { ...options, once: true });
  video.addEventListener('play', () => {
    if (video.currentTime < start || video.currentTime >= end) video.currentTime = start;
    clearInterval(boundaryCheck);
    boundaryCheck = setInterval(stopAtEnd, 30);
  }, options);
  video.addEventListener('pause', () => clearInterval(boundaryCheck), options);
  video.addEventListener('seeking', () => {
    if (video.currentTime < start) video.currentTime = start;
    stopAtEnd();
  }, options);
  video.addEventListener('timeupdate', stopAtEnd, options);
  container.replaceChildren(video);
  video.src = clip.source_url;

  return () => {
    events.abort();
    clearInterval(boundaryCheck);
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  };
}

let youtubeApi;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeApi) {
    youtubeApi = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => fail(), 10000);
      function fail() {
        clearTimeout(timer);
        script.remove();
        youtubeApi = undefined;
        reject(new Error('YouTube oynatıcısı yüklenemedi.'));
      }
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        resolve(window.YT);
      };
      script.onerror = fail;
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.append(script);
    });
  }
  return youtubeApi;
}

function youtubePlayer(container, clip, id, onError) {
  const placeholder = document.createElement('div');
  container.replaceChildren(placeholder);
  const { start_s: start, end_s: end } = clip;
  let destroyed = false;
  let player;
  let timer;
  let lastTime;
  const readiness = setTimeout(() => { if (!destroyed) onError(); }, 14000);
  loadYouTubeApi().then((YT) => {
    if (destroyed) return;
    player = new YT.Player(placeholder, {
      videoId: id,
      playerVars: { start, end, playsinline: 1, origin: location.origin },
      events: {
        onReady: ({ target }) => {
          clearTimeout(readiness);
          target.getIframe().title = clip.title;
          target.mute();
          target.loadVideoById({ videoId: id, startSeconds: start, endSeconds: end });
        },
        onStateChange: ({ target, data }) => {
          clearInterval(timer);
          if (data !== YT.PlayerState.PLAYING) return;
          const duration = target.getDuration();
          if (duration && duration < end) {
            target.pauseVideo();
            onError();
            return;
          }
          if (lastTime >= end) target.seekTo(start, true);
          lastTime = undefined;
          timer = setInterval(() => {
            const time = target.getCurrentTime();
            if (time < start - 0.2) target.seekTo(start, true);
            if (time >= end) {
              lastTime = time;
              target.pauseVideo();
            }
          }, 70);
        },
        onError: () => { clearInterval(timer); clearTimeout(readiness); onError(); },
      },
    });
  }).catch(() => { clearTimeout(readiness); if (!destroyed) onError(); });
  return () => {
    destroyed = true;
    clearInterval(timer);
    clearTimeout(readiness);
    player?.destroy();
    placeholder.remove();
  };
}

export function mountPlayer(container, clip, onError) {
  const id = youtubeId(clip.source_url);
  return id ? youtubePlayer(container, clip, id, onError) : nativePlayer(container, clip, onError);
}
