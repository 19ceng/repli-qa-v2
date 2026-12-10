const form = document.getElementById("queryForm");
const input = document.getElementById("queryInput");
const waitingState = document.getElementById("waitingState");
const emptyState = document.getElementById("emptyState");
const playerArea = document.getElementById("playerArea");
const embedErrorBox = document.getElementById("embedErrorBox");
const embedErrorTitle = document.getElementById("embedErrorTitle");
const embedErrorDetail = document.getElementById("embedErrorDetail");
const playerStateBadge = document.getElementById("playerStateBadge");
const currentTimeReadout = document.getElementById("currentTimeReadout");
const manualPlayBtn = document.getElementById("manualPlayBtn");

const YT_STATE_LABELS = {
  [-1]: "UNSTARTED",
  0: "ENDED",
  1: "PLAYING",
  2: "PAUSED",
  3: "BUFFERING",
  5: "CUED",
};

const YT_ERROR_MESSAGES = {
  2: "Geçersiz video parametresi gönderildi (Hata kodu: 2).",
  5: "HTML5 oynatıcı hatası nedeniyle video yüklenemedi (Hata kodu: 5).",
  100: "Video bulunamadı veya kaldırılmış (Hata kodu: 100).",
  101: "Video sahibi embed oynatmaya izin vermiyor (Hata kodu: 101).",
  150: "Video sahibi embed oynatmaya izin vermiyor (Hata kodu: 150).",
  153: "İstemci kimliği veya HTTP Referer/origin doğrulama hatası (Hata kodu: 153).",
};

let ytPlayer = null;
let ytPlayerReady = false;
let ytApiReady = false;
let pendingClip = null;
let activeClip = null;
let monitorTimer = null;
let fallbackTriedForClip = null;

function extractYoutubeId(sourceUrl) {
  if (!sourceUrl || typeof sourceUrl !== "string") return "";
  try {
    const parsed = new URL(sourceUrl);
    if (parsed.hostname === "youtu.be" || parsed.hostname === "www.youtu.be") {
      return parsed.pathname.replace(/^\/+/, "").split("/")[0];
    }
    if (parsed.pathname.startsWith("/embed/")) {
      return parsed.pathname.split("/")[2] || "";
    }
    return parsed.searchParams.get("v") || "";
  } catch {
    return "";
  }
}

function setPlaybackState(label) {
  playerStateBadge.textContent = label;
}

function showEmbedError(code, clip) {
  const msg = YT_ERROR_MESSAGES[code] || `YouTube oynatma hatası oluştu (Hata kodu: ${code}).`;
  embedErrorTitle.textContent = `YouTube Embed Hatası (${code})`;
  const url = clip && clip.source_url ? `${clip.source_url}&t=${clip.start_s}s` : "#";
  embedErrorDetail.textContent = `${msg} Orijinal kaynak bağlantısı: ${url}`;
  embedErrorBox.classList.remove("hidden");
  setPlaybackState(`ERROR_${code}`);
}

function clearEmbedError() {
  embedErrorBox.classList.add("hidden");
  embedErrorDetail.textContent = "";
}

function stopTimeMonitor() {
  if (monitorTimer !== null) {
    clearInterval(monitorTimer);
    monitorTimer = null;
  }
}

function startTimeMonitor() {
  stopTimeMonitor();
  monitorTimer = setInterval(() => {
    if (!ytPlayer || typeof ytPlayer.getCurrentTime !== "function" || !activeClip) return;
    const t = Number(ytPlayer.getCurrentTime() || 0);
    currentTimeReadout.textContent = `${t.toFixed(1)}s`;
    if (activeClip.end_s > 0 && t >= activeClip.end_s) {
      if (typeof ytPlayer.pauseVideo === "function") {
        ytPlayer.pauseVideo();
      }
      setPlaybackState("ENDED");
      stopTimeMonitor();
    }
  }, 250);
}

async function triggerFallbackOnEmbedFailure(failedClip, errorCode) {
  if (!failedClip || failedClip.clip_id === "FALLBACK_01" || fallbackTriedForClip === failedClip.clip_id) {
    return;
  }
  fallbackTriedForClip = failedClip.clip_id;
  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "" }),
    });
    const data = await res.json();
    if (data && data.clip) {
      renderDecision(data.decision, data.clip, false);
      showEmbedError(errorCode, failedClip);
      embedErrorDetail.textContent += " Güvenli fallback klibine geçildi.";
    }
  } catch {
    // Hata mesajı kullanıcıda görünür kalır.
  }
}

function loadClipInPlayer(clip) {
  const videoId = extractYoutubeId(clip.source_url) || clip.youtube_id;
  if (!videoId) {
    showEmbedError(2, clip);
    return;
  }
  activeClip = clip;
  currentTimeReadout.textContent = `${clip.start_s}.0s`;
  setPlaybackState("UNSTARTED");

  if (!ytApiReady || typeof window.YT === "undefined" || !window.YT.Player) {
    pendingClip = clip;
    return;
  }

  if (!ytPlayer) {
    pendingClip = clip;
    ytPlayer = new window.YT.Player("ytPlayerHost", {
      width: "100%",
      height: "100%",
      playerVars: {
        rel: 0,
        modestbranding: 1,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          ytPlayerReady = true;
          // onReady yalnızca oynatıcı hazırdır; PLAYING sayılmaz.
          setPlaybackState("READY");
          const targetClip = pendingClip || activeClip;
          pendingClip = null;
          if (targetClip && typeof ytPlayer.loadVideoById === "function") {
            ytPlayer.loadVideoById({
              videoId: extractYoutubeId(targetClip.source_url) || targetClip.youtube_id,
              startSeconds: targetClip.start_s,
              endSeconds: targetClip.end_s,
            });
          }
        },
        onStateChange: (event) => {
          const label = YT_STATE_LABELS[event.data] || "UNSTARTED";
          setPlaybackState(label);
          if (event.data === 1) {
            startTimeMonitor();
          } else if (event.data === 0 || event.data === 2) {
            stopTimeMonitor();
          }
        },
        onError: (event) => {
          stopTimeMonitor();
          const code = Number(event.data || 0);
          showEmbedError(code, activeClip);
          triggerFallbackOnEmbedFailure(activeClip, code);
        },
      },
    });
    return;
  }

  if (!ytPlayerReady) {
    pendingClip = clip;
    return;
  }

  if (typeof ytPlayer.loadVideoById === "function") {
    ytPlayer.loadVideoById({
      videoId,
      startSeconds: clip.start_s,
      endSeconds: clip.end_s,
    });
  }
}

window.onYouTubeIframeAPIReady = function () {
  ytApiReady = true;
  if (pendingClip) {
    const clip = pendingClip;
    pendingClip = null;
    loadClipInPlayer(clip);
  }
};

function renderDecision(decision, clip, resetError = true) {
  if (resetError) {
    clearEmbedError();
    fallbackTriedForClip = null;
  }

  document.getElementById("mClipId").textContent = decision.clip_id;
  document.getElementById("mLayer").textContent = decision.layer;
  document.getElementById("mConfidence").textContent = String(decision.confidence);
  document.getElementById("mFallback").textContent = String(decision.fallback);
  document.getElementById("mLatency").textContent = `${decision.latency_ms} ms`;
  document.getElementById("mReason").textContent = decision.reason;
  document.getElementById("rawJson").textContent = JSON.stringify(decision, null, 2);

  if (clip) {
    document.getElementById("mWindow").textContent = `${clip.start_s}s – ${clip.end_s}s`;
    document.getElementById("clipCategory").textContent = clip.category;
    document.getElementById("clipWindow").textContent = `${clip.start_s}s – ${clip.end_s}s (${clip.duration_s} sn)`;
    document.getElementById("clipTitle").textContent = clip.title;
    document.getElementById("clipSummary").textContent = clip.transcript;
    document.getElementById("clipInstructor").textContent = `Kanal: ${clip.channel} · ${clip.video_title}`;
    document.getElementById("ytLink").href = `${clip.source_url}&t=${clip.start_s}s`;
    loadClipInPlayer(clip);
  }
}

async function askDrawSelect(query) {
  emptyState.classList.add("hidden");
  playerArea.classList.add("hidden");
  waitingState.classList.remove("hidden");
  stopTimeMonitor();

  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    waitingState.classList.add("hidden");
    playerArea.classList.remove("hidden");
    renderDecision(data.decision, data.clip, true);
  } catch (err) {
    waitingState.classList.add("hidden");
    emptyState.classList.remove("hidden");
    document.getElementById("mReason").textContent = `İstek hatası: ${err.message}`;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  askDrawSelect(input.value);
});

document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    input.value = btn.dataset.q || "";
    askDrawSelect(input.value);
  });
});

if (manualPlayBtn) {
  manualPlayBtn.addEventListener("click", () => {
    if (ytPlayer && typeof ytPlayer.playVideo === "function") {
      ytPlayer.playVideo();
    }
  });
}

window.DrawSelectPlayer = {
  extractYoutubeId,
  YT_STATE_LABELS,
  YT_ERROR_MESSAGES,
};
