const byId = (id) => document.getElementById(id);
const clips = new Map(JSON.parse(byId("clips").textContent).map((clip) => [clip.clip_id, clip]));
const form = byId("ask");
const question = byId("question");
const submit = byId("submit");
const portal = byId("portal");
const status = byId("status");
const audio = byId("player");
const video = byId("clip-video");
const sound = byId("sound");
let active = audio;
let segment;
let state = "idle";
let segmentFrame = 0;
const layers = {rules: "Kural", llm: "Model", fallback: "Fallback"};

function updateSound() {
  sound.textContent = active.paused ? (active === video ? "Klibi oynat" : "Sesi aç") : "Duraklat";
  sound.setAttribute("aria-pressed", String(!active.paused));
}

async function playCurrent() {
  const media = active;
  const selection = segment;
  try {
    if (media === video && selection && (
      video.currentTime < selection.start_s || video.currentTime >= selection.end_s - .03
    )) {
      video.currentTime = selection.start_s;
    }
    await media.play();
  } catch (error) {
    if (media === active && selection === segment && error.name !== "AbortError") {
      status.textContent = error.name === "NotAllowedError"
        ? "Oynatmak için üstteki oynatma düğmesine bas."
        : "Klip yüklenemedi. Kaynağı ve Türkçe aktarımı aşağıda bulabilirsin.";
    }
  }
  updateSound();
}

function changeMedia(media) {
  active.pause();
  active = media;
  updateSound();
}

function startWaiting() {
  if (state === "waiting") return;
  state = "waiting";
  portal.dataset.mode = "waiting";
  status.textContent = "Kronos bekliyor…";
  video.hidden = true;
  segment = undefined;
  changeMedia(audio);
  if (audio.getAttribute("src") !== audio.dataset.static) audio.src = audio.dataset.static;
  audio.loop = true;
  void playCurrent();
}

function stopAtEnd() {
  if (active !== video || !segment) return;
  if (video.currentTime >= segment.end_s - .03) {
    video.pause();
    if (Math.abs(video.currentTime - segment.end_s) > .001) video.currentTime = segment.end_s;
    status.textContent = "Klip bitti. Yeni bir soru sorabilirsin.";
    updateSound();
  }
}

function watchSegment() {
  segmentFrame = 0;
  stopAtEnd();
  if (active === video && !video.paused) segmentFrame = requestAnimationFrame(watchSegment);
}

question.addEventListener("input", () => {
  if (question.value.trim()) startWaiting();
  else if (state === "waiting") {
    audio.pause();
    delete portal.dataset.mode;
    state = "idle";
    status.textContent = "Portal hazır.";
  }
});

sound.addEventListener("click", () => {
  if (!active.getAttribute("src")) startWaiting();
  else if (active.paused) void playCurrent();
  else active.pause();
});
for (const media of [audio, video]) {
  for (const event of ["play", "pause", "ended"]) media.addEventListener(event, updateSound);
  media.addEventListener("ended", () => {
    if (active === media) status.textContent = "Klip bitti. Yeni bir soru sorabilirsin.";
  });
  media.addEventListener("error", () => {
    if (active === media) status.textContent = "Klip yüklenemedi. Kaynağı ve Türkçe aktarımı aşağıda bulabilirsin.";
  });
}
video.addEventListener("playing", () => {
  if (!segmentFrame) segmentFrame = requestAnimationFrame(watchSegment);
});
video.addEventListener("timeupdate", stopAtEnd);

document.querySelectorAll(".examples button").forEach((button) => {
  button.addEventListener("click", () => {
    if (submit.disabled) return;
    question.value = button.textContent;
    question.focus();
    startWaiting();
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  startWaiting();
  submit.disabled = true;
  question.readOnly = true;
  status.textContent = "Klip seçiliyor…";
  const started = performance.now();
  let selection;
  try {
    const response = await fetch("/api/route", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({question: question.value}),
      signal: AbortSignal.timeout(4000),
    });
    selection = await response.json();
    if (!clips.has(selection.clip_id) || !Object.hasOwn(layers, selection.layer)) throw new Error();
  } catch {
    selection = {
      clip_id: "FALLBACK_01", reason: "Sunucudan geçerli bir seçim alınamadı.",
      layer: "fallback", latency_ms: performance.now() - started,
    };
  }

  const clip = clips.get(selection.clip_id);
  audio.pause();
  portal.dataset.mode = "opening";
  status.textContent = "Portal açılıyor…";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  await new Promise((resolve) => setTimeout(resolve, reducedMotion ? 60 : 700));

  byId("clip-title").textContent = clip.title;
  byId("transcript").textContent = clip.transcript;
  byId("reason").textContent = selection.reason;
  byId("duration").textContent = layers[selection.layer] + " · " + selection.latency_ms.toFixed(2) + " ms";
  byId("sources").replaceChildren();
  if (clip.playback_url) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = clip.source_url;
    link.textContent = "NASA SVS · " + clip.start_s + "–" + clip.end_s + " sn";
    item.append(link);
    byId("sources").append(item);
  }

  byId("result").hidden = false;
  delete portal.dataset.mode;
  state = "answer";
  status.textContent = clip.playback_url ? "Kaynak aralığı hazır." : "Kronos’un yedek klibi hazır.";
  if (clip.playback_url) {
    video.hidden = false;
    segment = {start_s: 0, end_s: clip.end_s - clip.start_s};
    changeMedia(video);
    video.src = clip.playback_url;
    void playCurrent();
  } else {
    changeMedia(audio);
    audio.loop = false;
    audio.src = audio.dataset.static.replace("WAIT_01.wav", clip.audio);
    void playCurrent();
  }
  submit.disabled = false;
  question.readOnly = false;
});
