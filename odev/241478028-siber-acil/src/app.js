(function () {
  'use strict';

  const LAYER_STYLES = {
    keyword: { text: 'keyword · Deterministik Ön Katman', cls: 'badge-ok' },
    llm: { text: 'llm · Hafif LLM Seçici (Sunucu)', cls: 'badge' },
    fallback: { text: 'fallback · Güvenli Fallback (FALLBACK_01)', cls: 'badge-danger' },
    wait: { text: 'Bekleme Döngüsü Aktif', cls: 'badge-ok' },
  };

  const el = id => document.getElementById(id);
  const els = {
    modePill: el('mode-pill'),
    playWaitBtn: el('play-wait-btn'),
    askForm: el('ask-form'),
    askInput: el('ask-input'),
    askBtn: el('ask-btn'),
    quickChips: el('quick-chips'),
    categoryList: el('category-list'),
    canvas: el('clip-canvas'),
    iframe: el('clip-iframe'),
    replayBtn: el('replay-btn'),
    soundBtn: el('sound-btn'),
    timeReadout: el('time-readout'),
    detailCategory: el('detail-category'),
    detailLayer: el('detail-layer'),
    detailTitle: el('detail-title'),
    sourceLink: el('source-link'),
    sourceMeta: el('source-meta'),
    metricLayer: el('metric-layer'),
    metricConfidence: el('metric-confidence'),
    confFill: el('conf-fill'),
    metricLatency: el('metric-latency'),
    reasonText: el('reason-text'),
    transcriptBox: el('transcript-box'),
    jsonOutput: el('json-output'),
    catalogTitle: el('catalog-title'),
    resultCount: el('result-count'),
    catalogSearch: el('catalog-search'),
    cardsGrid: el('cards-grid'),
    emptyState: el('empty-state'),
  };

  let catalog = null;
  let axesById = new Map();
  let clipsById = new Map();
  let router = null;
  let serverAvailable = false;
  let activeAxis = 'all';
  let selectedClipId = null;
  let routeToken = 0;

  const player = new window.SiberAcilPlayer(els.canvas, els.iframe, {
    onModeChange: ({ mode }) => {
      els.replayBtn.disabled = mode === 'wait';
    },
    onTimeUpdate: text => {
      els.timeReadout.textContent = text;
    },
  });

  async function detectServerEndpoint() {
    if (!window.location || window.location.protocol === 'file:') {
      els.modePill.textContent = 'Deterministik + Güvenli Fallback (Statik)';
      return;
    }
    try {
      const resp = await fetch('/api/health', { cache: 'no-store' });
      if (resp.ok) {
        const info = await resp.json();
        serverAvailable = Boolean(info && info.ok);
        if (serverAvailable && info.mode === 'hybrid-server') {
          els.modePill.textContent = 'Sunucu Hibrit Mod (Env API Aktif)';
          els.modePill.classList.add('is-hybrid');
        } else if (serverAvailable) {
          els.modePill.textContent = 'Sunucu Deterministik Mod (API Key Yok)';
        }
        return;
      }
    } catch (_) {}
    serverAvailable = false;
    els.modePill.textContent = 'Statik Deterministik Mod · API Key İstemcide Yok';
  }

  function setLayerBadge(layerKey) {
    const info = LAYER_STYLES[layerKey] || { text: String(layerKey || 'fallback'), cls: 'badge' };
    els.detailLayer.className = 'badge ' + info.cls;
    els.detailLayer.textContent = info.text;
  }

  function renderDecisionMeta(decision) {
    const pct = Math.round((decision.confidence || 0) * 100);
    els.metricLayer.textContent = decision.layer || 'fallback';
    els.metricConfidence.textContent = `%${pct} (${Number(decision.confidence || 0).toFixed(2)})`;
    els.confFill.style.width = `${pct}%`;
    els.metricLatency.textContent = `${Number(decision.latency_ms || 0).toFixed(2)} ms`;
    els.reasonText.textContent = decision.reason || '—';
    setLayerBadge(decision.layer || 'fallback');
    els.jsonOutput.textContent = JSON.stringify(decision, null, 2);
  }

  function renderSourceBox(clip) {
    if (!clip) {
      els.sourceLink.href = '#';
      els.sourceLink.textContent = 'Bekleme döngüsü (soru bekleniyor)';
      els.sourceLink.removeAttribute('target');
      els.sourceMeta.textContent = 'Katalogdan 10–60 sn doğrulanmış kesit seçilir';
      return;
    }
    const dur = Number(clip.end_s) - Number(clip.start_s);
    const windowLabel = `${window.SiberAcilFormatClock(clip.start_s)} – ${window.SiberAcilFormatClock(clip.end_s)} (${dur} sn)`;
    els.sourceLink.href = clip.source_url;
    els.sourceLink.target = '_blank';
    els.sourceLink.rel = 'noopener noreferrer';
    els.sourceLink.textContent = clip.source_url;
    els.sourceMeta.textContent = `${clip.source_name || clip.clip_id} · Kesit: ${windowLabel}`;
  }

  function openWaitMode({ autoplay = false } = {}) {
    selectedClipId = null;
    els.detailCategory.textContent = 'WAIT_LOOP · Bekleme Döngüsü';
    els.detailTitle.textContent = 'SOC Acil Yönlendirme Bekleme Döngüsü';
    els.transcriptBox.textContent =
      'Soru gönderildiğinde bekleme döngüsü anında çalışır; JEV System One karar motoru yalnızca katalogdaki 10–60 sn kliplerden tek bir kesit seçer (soru anında yeni içerik üretilmez).';
    renderSourceBox(null);
    setLayerBadge('wait');
    els.metricLayer.textContent = 'wait';
    els.metricConfidence.textContent = '—';
    els.confFill.style.width = '100%';
    els.metricLatency.textContent = '0.00 ms';
    els.reasonText.textContent = 'Soru bekleniyor veya güvenlik ön-filtresinden geçiriliyor...';
    els.jsonOutput.textContent = '{}';

    for (const card of els.cardsGrid.children) {
      card.setAttribute('aria-pressed', 'false');
    }
    player.showWaitLoop({ autoplay });
  }

  function openClip(clip, { autoplay = true, decision = null } = {}) {
    selectedClipId = clip.clip_id;
    const axis = axesById.get(clip.category);
    const axisName = axis ? axis.name : clip.category;

    els.detailCategory.textContent = `${clip.clip_id} · ${axisName}`;
    els.detailTitle.textContent = clip.title;
    els.transcriptBox.textContent = clip.transcript;
    renderSourceBox(clip);

    const activeDecision = decision || {
      clip_id: clip.clip_id,
      category: clip.category,
      confidence: 1.0,
      reason: 'Katalog listesinden doğrudan seçilen doğrulanmış kesit oynatıldı.',
      fallback: clip.clip_id === catalog.fallback_clip_id,
      layer: clip.clip_id === catalog.fallback_clip_id ? 'fallback' : 'keyword',
      latency_ms: 0.0,
    };
    renderDecisionMeta(activeDecision);

    for (const card of els.cardsGrid.children) {
      card.setAttribute('aria-pressed', String(card.dataset.clipId === clip.clip_id));
    }
    player.loadClip(clip, axisName, { autoplay });
  }

  async function handleQuestion(queryText) {
    if (!router) return;
    const myToken = ++routeToken;
    els.askBtn.disabled = true;

    // 1. Kullanıcı sorusu gelir gelmez bekleme döngüsünü başlat
    openWaitMode({ autoplay: true });
    els.reasonText.textContent = 'Soru güvenlik ön-filtresinden ve yönlendiriciden geçiriliyor...';

    const visualStart = performance.now();
    const decision = await router.route(queryText, { serverAvailable });
    if (myToken !== routeToken) return;

    // Kısa görsel geçiş ki kullanıcı bekleme döngüsünün devreye girdiğini görsün
    // (gerçek router latency_ms değeri ASLA değiştirilmez)
    const elapsed = performance.now() - visualStart;
    if (elapsed < 420) {
      await new Promise(resolve => setTimeout(resolve, 420 - elapsed));
    }
    if (myToken !== routeToken) return;

    const targetClip = clipsById.get(decision.clip_id) || clipsById.get(catalog.fallback_clip_id);
    openClip(targetClip, { autoplay: true, decision });
    els.askBtn.disabled = false;
  }

  function buildCategories() {
    const counts = new Map();
    for (const clip of catalog.clips) {
      counts.set(clip.category, (counts.get(clip.category) || 0) + 1);
    }
    const items = [
      { id: 'all', name: 'Tüm Klipler', count: catalog.clips.length },
      ...(catalog.axes || []).map(a => ({ id: a.id, name: a.name, count: counts.get(a.id) || 0 })),
    ];

    els.categoryList.replaceChildren();
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'category-button';
      btn.dataset.category = item.id;
      btn.setAttribute('aria-pressed', String(item.id === activeAxis));
      btn.innerHTML = `<span>${item.name}</span><span class="category-count">${item.count}</span>`;
      btn.addEventListener('click', () => {
        activeAxis = item.id;
        for (const child of els.categoryList.children) {
          child.setAttribute('aria-pressed', String(child.dataset.category === activeAxis));
        }
        renderCards();
      });
      els.categoryList.append(btn);
    }
  }

  function renderCards() {
    const q = window.SiberAcilNormalize(els.catalogSearch.value.trim());
    const list = catalog.clips.filter(
      clip =>
        (activeAxis === 'all' || clip.category === activeAxis) &&
        (!q || clip._searchKey.includes(q))
    );

    const axis = axesById.get(activeAxis);
    els.catalogTitle.textContent = axis
      ? axis.name
      : `Katalog (${catalog.clips.length - 1} Acil Klip + 1 Güvenli Fallback)`;
    els.resultCount.textContent = `${list.length} klip gösteriliyor (10–60 sn)`;
    els.emptyState.hidden = list.length > 0;

    const fragment = document.createDocumentFragment();
    for (const clip of list) {
      const axisName = axesById.get(clip.category)?.name || clip.category;
      const dur = Number(clip.end_s) - Number(clip.start_s);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'clip-card';
      btn.dataset.clipId = clip.clip_id;
      btn.setAttribute('aria-pressed', String(clip.clip_id === selectedClipId));

      btn.innerHTML = `
        <span class="card-thumb">
          <img src="${clip._poster}" alt="" loading="lazy">
          <span class="card-duration">${window.SiberAcilFormatClock(clip.start_s)}–${window.SiberAcilFormatClock(clip.end_s)} (${dur}s)</span>
        </span>
        <span class="card-body">
          <span class="card-title">${clip.title}</span>
          <span class="card-meta">${clip.clip_id} · ${axisName}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        openClip(clip, { autoplay: true });
        document.getElementById('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      fragment.append(btn);
    }
    els.cardsGrid.replaceChildren(fragment);
  }

  async function init() {
    try {
      const resp = await fetch('catalog.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error('catalog.json okunamadı');
      catalog = await resp.json();
    } catch (err) {
      els.reasonText.textContent =
        'catalog.json yüklenemedi. Lütfen uygulamayı yerel sunucu ile açın: python src/server.py';
      return;
    }

    axesById = new Map((catalog.axes || []).map(a => [a.id, a]));
    clipsById = new Map(catalog.clips.map(c => [c.clip_id, c]));
    router = new window.SiberAcilRouter(catalog);

    for (const clip of catalog.clips) {
      const axisName = axesById.get(clip.category)?.name || clip.category;
      clip._searchKey = window.SiberAcilNormalize(
        [clip.clip_id, clip.title, axisName, clip.source_name, clip.transcript, ...(clip.tags || [])].join(' ')
      );
      clip._poster = window.SiberAcilCreatePoster(clip, axisName);
    }

    buildCategories();
    renderCards();
    openWaitMode({ autoplay: false });
    detectServerEndpoint();
  }

  els.askForm.addEventListener('submit', e => {
    e.preventDefault();
    handleQuestion(els.askInput.value);
  });

  els.quickChips.addEventListener('click', e => {
    const chip = e.target.closest('button[data-prompt]');
    if (!chip) return;
    els.askInput.value = chip.dataset.prompt;
    handleQuestion(chip.dataset.prompt);
  });

  els.playWaitBtn.addEventListener('click', () => openWaitMode({ autoplay: true }));
  els.replayBtn.addEventListener('click', () => player.replayCurrentClip());

  els.soundBtn.addEventListener('click', () => {
    const next = !player.soundEnabled;
    player.setSoundEnabled(next);
    els.soundBtn.setAttribute('aria-pressed', String(next));
    els.soundBtn.textContent = next ? '🔊 Bekleme Sesi: Açık' : '🔇 Bekleme Sesi: Kapalı';
  });

  els.catalogSearch.addEventListener('input', renderCards);

  init();
})();
