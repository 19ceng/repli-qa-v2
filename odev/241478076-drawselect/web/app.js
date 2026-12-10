const form = document.getElementById("queryForm");
const input = document.getElementById("queryInput");
const waitingState = document.getElementById("waitingState");
const emptyState = document.getElementById("emptyState");
const playerArea = document.getElementById("playerArea");

async function askDrawSelect(query) {
  emptyState.classList.add("hidden");
  playerArea.classList.add("hidden");
  waitingState.classList.remove("hidden");

  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    const d = data.decision;
    const clip = data.clip;

    document.getElementById("mClipId").textContent = d.clip_id;
    document.getElementById("mLayer").textContent = d.layer;
    document.getElementById("mConfidence").textContent = String(d.confidence);
    document.getElementById("mFallback").textContent = String(d.fallback);
    document.getElementById("mLatency").textContent = `${d.latency_ms} ms`;
    document.getElementById("mReason").textContent = d.reason;
    document.getElementById("rawJson").textContent = JSON.stringify(d, null, 2);

    if (clip) {
      document.getElementById("clipCategory").textContent = clip.category;
      document.getElementById("clipWindow").textContent = `${clip.start_s}s – ${clip.end_s}s (${clip.duration_s} sn)`;
      document.getElementById("clipTitle").textContent = clip.title;
      document.getElementById("clipSummary").textContent = clip.transcript;
      document.getElementById("clipInstructor").textContent = `Kanal: ${clip.channel} · ${clip.video_title}`;
      document.getElementById("ytLink").href = `${clip.source_url}&t=${clip.start_s}s`;
      document.getElementById("ytFrame").src =
        clip.embed_url || `https://www.youtube-nocookie.com/embed/${clip.youtube_id}?start=${clip.start_s}&end=${clip.end_s}`;
    }

    waitingState.classList.add("hidden");
    playerArea.classList.remove("hidden");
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
