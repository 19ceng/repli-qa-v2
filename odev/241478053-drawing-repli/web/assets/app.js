"use strict";

const byId = (id) => document.getElementById(id);
const form = byId("question-form");
const question = byId("question");
const slot = byId("player-slot");
const stage = byId("stage");
const stageContent = byId("stage-content");
const details = byId("result-details");
const status = byId("status");
const playToggle = byId("play-toggle");
const replay = byId("replay");
const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
let active;
let youtubeReady;

function showStage(message, waiting = false) {
  const icon = document.createElement("span");
  icon.className = waiting ? "sketch-loader" : "stage-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = waiting ? "" : "▷";
  const text = document.createElement("p");
  text.textContent = message;
  stageContent.replaceChildren(icon, text);
  stageContent.hidden = false;
  stage.setAttribute("aria-busy", String(waiting));
}

function clearPlayer(session) {
  clearTimeout(session.readyDeadline);
  clearTimeout(session.playDeadline);
  clearInterval(session.rangeCheck);
  if (session.player) {
    session.player.destroy();
    session.player = null;
  }
  slot.replaceChildren();
  playToggle.disabled = true;
  replay.disabled = true;
  playToggle.textContent = "Oynat";
}

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeReady) return youtubeReady;

  youtubeReady = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    const deadline = setTimeout(failed, 9000);
    function failed() {
      clearTimeout(deadline);
      delete window.onYouTubeIframeAPIReady;
      script.remove();
      reject(new Error("YouTube API unavailable"));
    }
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(deadline);
      delete window.onYouTubeIframeAPIReady;
      resolve(window.YT);
    };
    script.addEventListener("error", failed, { once: true });
    document.head.append(script);
  }).catch((error) => {
    youtubeReady = undefined;
    throw error;
  });
  return youtubeReady;
}

function playbackRecord(clip, clipId) {
  const idMatch = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/.exec(clip.source_url);
  const { start_s: start, end_s: end } = clip;
  if (clip.clip_id !== clipId || !idMatch || !Number.isInteger(start) || !Number.isInteger(end)
      || start < 0 || end - start < 10 || end - start > 60 || typeof clip.title !== "string") {
    throw new Error("Invalid catalog record");
  }
  return { videoId: idMatch[1], startSeconds: start, endSeconds: end };
}

function showDecision(result, clip, bounds) {
  byId("clip-title").textContent = clip.title;
  byId("clip-range").textContent = "Başlangıç " + bounds.startSeconds + " sn · Bitiş " + bounds.endSeconds + " sn";
  byId("clip-reason").textContent = result.reason;
  byId("layer").textContent = result.layer;
  byId("latency").textContent = result.latency_ms + " ms";
  byId("confidence").textContent = percent.format(result.confidence);
  byId("fallback-badge").hidden = !result.fallback;
  byId("fallback-note").hidden = !result.fallback;
  const source = new URL(clip.source_url);
  source.searchParams.set("t", bounds.startSeconds + "s");
  byId("source-link").href = source.href;
  details.hidden = false;
}

function playbackError(session) {
  if (active !== session || session.failed) return;
  session.failed = true;
  clearPlayer(session);
  showStage("YouTube klibi yüklenemedi.");
  status.textContent = "İzlemek için kaynak bağlantısını kullanabilirsin.";
}

function watchPlaybackStart(session) {
  clearTimeout(session.playDeadline);
  session.playDeadline = setTimeout(() => {
    if (active !== session || session.failed || session.finished) return;
    if (session.player.getPlayerState() !== window.YT.PlayerState.PLAYING) {
      status.textContent = "Oynatma başlamadı. Oynat’a tekrar basabilir veya kaynak bağlantısını açabilirsin.";
    }
  }, 10000);
}

function startSegment(session) {
  session.finished = false;
  session.correctedStart = false;
  status.textContent = "";
  watchPlaybackStart(session);
  session.player.loadVideoById({ ...session.bounds });
}

function finishSegment(session) {
  if (session.finished) return;
  session.finished = true;
  clearTimeout(session.playDeadline);
  playToggle.textContent = "Oynat";
  status.textContent = "Klip aralığı tamamlandı.";
  if (session.player.getPlayerState() === window.YT.PlayerState.PLAYING) {
    session.player.pauseVideo();
  }
}

function enforceRange(session) {
  if (active !== session || session.failed || !session.player) return;
  const player = session.player;
  if (player.getPlayerState() !== window.YT.PlayerState.PLAYING) return;

  const time = player.getCurrentTime();
  if (session.finished || time >= session.bounds.endSeconds) {
    if (session.finished) player.pauseVideo();
    else finishSegment(session);
  } else if (time < session.bounds.startSeconds - 0.25 && !session.correctedStart) {
    // YouTube can seek to a nearby keyframe. Correct once and keep the end guard active.
    session.correctedStart = true;
    player.seekTo(session.bounds.startSeconds, true);
  } else if (time >= session.bounds.startSeconds) {
    session.correctedStart = false;
  }
}

async function showPlayer(session) {
  try {
    const api = await loadYouTube();
    if (active !== session) return;

    const mount = document.createElement("div");
    slot.replaceChildren(mount);
    session.readyDeadline = setTimeout(() => playbackError(session), 10000);
    session.player = new api.Player(mount, {
      width: "100%",
      height: "100%",
      videoId: session.bounds.videoId,
      playerVars: { controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, origin: window.location.origin },
      events: {
        onReady(event) {
          if (active !== session || session.failed) return;
          session.player = event.target;
          clearTimeout(session.readyDeadline);
          const frame = event.target.getIframe();
          frame.title = "Seçilen çizim klibi";
          stageContent.hidden = true;
          stage.setAttribute("aria-busy", "false");
          playToggle.disabled = false;
          replay.disabled = false;
          startSegment(session);
          if (!session.failed) session.rangeCheck = setInterval(() => enforceRange(session), 80);
        },
        onStateChange(event) {
          if (active !== session || session.failed) return;
          if (event.data === api.PlayerState.ENDED) {
            finishSegment(session);
          } else if (event.data === api.PlayerState.PLAYING) {
            clearTimeout(session.playDeadline);
            status.textContent = "";
            playToggle.textContent = "Duraklat";
            enforceRange(session);
          } else if (event.data === api.PlayerState.PAUSED) {
            playToggle.textContent = "Oynat";
          }
        },
        onAutoplayBlocked() {
          if (active !== session || session.failed) return;
          clearTimeout(session.playDeadline);
          status.textContent = "Otomatik oynatma engellendi. Klibi başlatmak için Oynat’a bas.";
          playToggle.textContent = "Oynat";
        },
        onError() { playbackError(session); },
      },
    });
  } catch {
    playbackError(session);
  }
}

async function jsonResponse(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Request failed");
  return response.json();
}

async function search(event) {
  event.preventDefault();
  const query = question.value.trim();
  if (!query) {
    question.setCustomValidity("Bir çizim sorusu yaz.");
    question.reportValidity();
    return;
  }
  if (active) {
    const previous = active;
    active = null;
    previous.abort.abort();
    clearPlayer(previous);
  }
  const session = { abort: new AbortController() };
  active = session;
  details.hidden = true;
  status.textContent = "Karar hazırlanıyor.";
  showStage("Katalogda uygun klip aranıyor…", true);
  if (window.matchMedia("(max-width: 630px)").matches) {
    byId("result-panel").scrollIntoView({ block: "start" });
  }
  const { signal } = session.abort;

  try {
    const decision = await jsonResponse("/api/route", {
      method: "POST", signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    if (!/^[a-z0-9-]+$/.test(decision.clip_id)) throw new Error("Invalid clip ID");
    const clip = await jsonResponse("/api/catalog/" + encodeURIComponent(decision.clip_id), { signal });
    if (active !== session) return;
    session.bounds = playbackRecord(clip, decision.clip_id);
    showDecision(decision, clip, session.bounds);
    status.textContent = "Seçilen klip yükleniyor.";
    showStage("YouTube oynatıcı hazırlanıyor…", true);
    void showPlayer(session);
  } catch {
    if (active !== session) return;
    showStage("Klip bilgisi alınamadı.");
    status.textContent = "Uygulama bağlantısını kontrol ederek yeniden dene.";
  }
}

function updateCounter() {
  question.setCustomValidity("");
  byId("counter").textContent = question.value.length + " / 500";
}

question.addEventListener("input", updateCounter);
form.addEventListener("submit", search);
async function loadExamples() {
  const list = byId("example-list");
  const message = byId("examples-status");
  try {
    const questions = await jsonResponse("/api/examples");
    for (const text of questions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        question.value = text;
        updateCounter();
        question.focus({ preventScroll: true });
        byId("examples").open = false;
        form.requestSubmit();
      });
      list.append(button);
    }
    byId("examples-summary").textContent = "Örnek sorular (" + questions.length + ")";
    message.hidden = true;
  } catch {
    message.textContent = "Örnek sorular yüklenemedi. Sayfayı yenileyerek tekrar dene.";
  }
}
void loadExamples();
playToggle.addEventListener("click", () => {
  if (!active?.player) return;
  if (active.finished) startSegment(active);
  else if (active.player.getPlayerState() === window.YT.PlayerState.PLAYING) active.player.pauseVideo();
  else {
    watchPlaybackStart(active);
    active.player.playVideo();
  }
});
replay.addEventListener("click", () => {
  if (active?.player) startSegment(active);
});
