const el = {
  archiveStatus: document.getElementById("archive-status"),
  engineMode: document.getElementById("engine-mode"),
  categoryList: document.getElementById("category-list"),
  catCount: document.getElementById("cat-count"),
  askForm: document.getElementById("ask-form"),
  questionInput: document.getElementById("question-input"),
  submitBtn: document.getElementById("submit-btn"),
  waitingOverlay: document.getElementById("waiting-overlay"),
  ytPlayer: document.getElementById("yt-player"),
  clipCategoryLabel: document.getElementById("clip-category-label"),
  clipTitle: document.getElementById("clip-title"),
  layerBadge: document.getElementById("layer-badge"),
  latencyBadge: document.getElementById("latency-badge"),
  metricClipId: document.getElementById("metric-clip-id"),
  metricInterval: document.getElementById("metric-interval"),
  metricConfidence: document.getElementById("metric-confidence"),
  metricFallback: document.getElementById("metric-fallback"),
  reasonText: document.getElementById("reason-text"),
  sourceChannel: document.getElementById("source-channel"),
  sourceLink: document.getElementById("source-link"),
  transcriptText: document.getElementById("transcript-text"),
  catalogGrid: document.getElementById("catalog-grid"),
  catalogCount: document.getElementById("catalog-count"),
  catalogSearch: document.getElementById("catalog-search"),
  catalogEmpty: document.getElementById("catalog-empty"),
};

let catalog = null;
let selectedCategory = "all";
let selectedClipId = null;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function normalizeTr(str) {
  return String(str || "")
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function loadClipIntoStage(clip, decision = null, { autoplay = false } = {}) {
  selectedClipId = clip.clip_id;
  const dur = Math.max(0, Number(clip.end_s) - Number(clip.start_s));
  const autoParam = autoplay ? "&autoplay=1" : "";
  el.ytPlayer.src = `https://www.youtube.com/embed/${clip.youtube_id}?start=${clip.start_s}&end=${clip.end_s}&rel=0${autoParam}`;

  el.clipCategoryLabel.textContent = `KATEGORİ: ${(clip.category_label || clip.category).toUpperCase()}`;
  el.clipTitle.textContent = clip.title;
  el.metricClipId.textContent = clip.clip_id;
  el.metricInterval.textContent = `${formatTime(clip.start_s)} – ${formatTime(clip.end_s)} (${dur} sn)`;
  el.sourceChannel.textContent = clip.channel || "YouTube";
  el.sourceLink.href = `${clip.source_url}&t=${clip.start_s}s`;
  el.transcriptText.textContent = clip.transcript || "—";

  if (decision) {
    const layer = decision.layer || (decision.fallback ? "fallback" : "keyword");
    const pct = Math.round((decision.confidence || 0) * 100);
    el.layerBadge.textContent = `katman: ${layer}`;
    el.layerBadge.className = `badge badge-${layer}`;
    el.latencyBadge.textContent = `${decision.latency_ms} ms`;
    el.metricConfidence.textContent = `%${pct}`;
    el.metricFallback.textContent = decision.fallback ? "Evet (Güvenli Mod)" : "Hayır";
    el.reasonText.textContent = decision.reason;
  } else {
    el.layerBadge.textContent = "katman: katalog";
    el.layerBadge.className = "badge badge-keyword";
    el.latencyBadge.textContent = "— ms";
    el.metricConfidence.textContent = "—";
    el.metricFallback.textContent = clip.clip_id === "SATRANC_FALLBACK_01" ? "Evet" : "Hayır";
    el.reasonText.textContent = "Katalogdan doğrudan seçildi.";
  }

  for (const card of el.catalogGrid.children) {
    card.setAttribute("aria-pressed", String(card.dataset.clipId === selectedClipId));
  }
}

function renderCategories() {
  const categories = [{ id: "all", name: "Tümü" }, ...catalog.categories];
  el.catCount.textContent = String(catalog.categories.length);
  el.categoryList.replaceChildren(
    ...categories.map((cat) => {
      const count =
        cat.id === "all"
          ? catalog.clips.length
          : catalog.clips.filter((c) => c.category === cat.id).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-btn";
      btn.dataset.category = cat.id;
      btn.setAttribute("aria-pressed", String(selectedCategory === cat.id));

      const nameSpan = document.createElement("span");
      nameSpan.textContent = cat.name;
      const countSpan = document.createElement("span");
      countSpan.textContent = String(count);

      btn.append(nameSpan, countSpan);
      btn.addEventListener("click", () => {
        selectedCategory = cat.id;
        for (const child of el.categoryList.children) {
          child.setAttribute("aria-pressed", String(child.dataset.category === selectedCategory));
        }
        renderCatalog();
      });
      return btn;
    })
  );
}

function renderCatalog() {
  const q = normalizeTr(el.catalogSearch.value.trim());
  const filtered = catalog.clips.filter((clip) => {
    const catOk = selectedCategory === "all" || clip.category === selectedCategory;
    if (!catOk) return false;
    if (!q) return true;
    const hay = normalizeTr(
      `${clip.clip_id} ${clip.title} ${clip.channel} ${(clip.tags || []).join(" ")} ${clip.transcript}`
    );
    return hay.includes(q);
  });

  el.catalogCount.textContent = String(filtered.length);
  el.catalogEmpty.hidden = filtered.length > 0;

  el.catalogGrid.replaceChildren(
    ...filtered.map((clip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "clip-card";
      btn.dataset.clipId = clip.clip_id;
      btn.setAttribute("aria-pressed", String(clip.clip_id === selectedClipId));

      const thumb = document.createElement("div");
      thumb.className = "clip-card-thumb";
      const img = document.createElement("img");
      img.src = `https://i.ytimg.com/vi/${clip.youtube_id}/hqdefault.jpg`;
      img.alt = clip.title;
      img.loading = "lazy";
      const dur = document.createElement("span");
      dur.className = "clip-card-dur";
      dur.textContent = `${clip.end_s - clip.start_s} sn`;
      thumb.append(img, dur);

      const body = document.createElement("div");
      body.className = "clip-card-body";
      const title = document.createElement("span");
      title.className = "clip-card-title";
      title.textContent = clip.title;
      const cat = document.createElement("span");
      cat.className = "clip-card-cat";
      cat.textContent = `${clip.channel} · ${clip.category_label}`;
      body.append(title, cat);

      btn.append(thumb, body);
      btn.addEventListener("click", () => {
        loadClipIntoStage(clip, null, { autoplay: true });
      });
      return btn;
    })
  );
}

async function handleAsk(questionText) {
  el.submitBtn.disabled = true;
  el.waitingOverlay.hidden = false;

  try {
    const [res] = await Promise.all([
      fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: questionText }),
      }),
      new Promise((resolve) => setTimeout(resolve, 480)),
    ]);

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "Sunucu hatası");
    }

    const chosen =
      data.meta?.clip ||
      catalog.clips.find((c) => c.clip_id === data.decision.clip_id) ||
      catalog.clips[catalog.clips.length - 1];

    loadClipIntoStage(chosen, data.decision, { autoplay: true });
  } catch (err) {
    el.reasonText.textContent = `İstek hatası: ${err.message}`;
  } finally {
    el.waitingOverlay.hidden = true;
    el.submitBtn.disabled = false;
  }
}

async function init() {
  const [catRes, healthRes] = await Promise.all([fetch("/api/catalog"), fetch("/api/health")]);
  catalog = await catRes.json();
  const health = await healthRes.json();

  el.archiveStatus.textContent = `${catalog.clips.length} KLİP HAZIR`;
  el.engineMode.textContent = health.llm_configured
    ? `Hibrit: Ön-Katman + ${health.model}`
    : "Deterministik + Güvenli Fallback Modu";

  renderCategories();
  renderCatalog();
  loadClipIntoStage(catalog.clips[0], null, { autoplay: false });

  el.askForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleAsk(el.questionInput.value);
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      el.questionInput.value = chip.dataset.q || "";
      handleAsk(el.questionInput.value);
    });
  });

  el.catalogSearch.addEventListener("input", renderCatalog);
}

init().catch((err) => {
  el.reasonText.textContent = `Başlatma hatası: ${err.message}`;
});
