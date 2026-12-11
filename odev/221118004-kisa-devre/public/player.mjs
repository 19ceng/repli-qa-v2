// Pure helpers shared by the browser UI and the unit tests (no DOM access here).

export const LAYER_LABEL = {
  guard: 'koruma süzgeci',
  keyword: 'anahtar kelime kuralı',
  llm: 'model (yalnız listeden seçim)',
  fallback: 'yedek klip',
};

/** Privacy-enhanced embed that plays only the clip window. `mute` adds mute=1; `autoplay:false` leaves a still poster (waiting clip under reduced motion). */
export function embedUrl(clip, origin, { mute = false, autoplay = true } = {}) {
  const params = new URLSearchParams({
    start: String(clip.start_s),
    end: String(clip.end_s),
    autoplay: autoplay ? '1' : '0',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (mute) params.set('mute', '1');
  if (origin) params.set('origin', origin);
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(clip.video_id)}?${params}`;
}

/** "1:09–2:04" */
export function clipRange(clip) {
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return `${mmss(clip.start_s)}–${mmss(clip.end_s)}`;
}

/** Latency in Turkish number format; sub-millisecond values keep one decimal. */
export function formatLatency(ms) {
  const value = ms < 10 ? ms.toFixed(1) : String(Math.round(ms));
  return `${value.replace('.', ',')} ms`;
}

/**
 * Turns the API decision and the catalog into what the page shows.
 * Everything played comes from the catalog; the decision only contributes ids and metadata.
 */
export function viewModel(decision, catalog) {
  // The attack clip is not browsable, but the router may answer with it.
  const answerable = catalog.attack_clip ? [...catalog.clips, catalog.attack_clip] : catalog.clips;
  const byId = new Map(answerable.map((c) => [c.clip_id, c]));
  const clip = byId.get(decision.clip_id) ?? byId.get(catalog.fallback_clip_id);
  const next = decision.next_clip_id ? byId.get(decision.next_clip_id) ?? null : null;
  return {
    clip,
    next,
    isFallback: decision.fallback === true || clip.clip_id === catalog.fallback_clip_id,
    isWarning: clip.kind === 'uyari',
    layer: LAYER_LABEL[decision.layer] ?? decision.layer,
    latency: formatLatency(Number(decision.latency_ms) || 0),
    confidence: `%${Math.round((Number(decision.confidence) || 0) * 100)}`,
    reason: String(decision.reason ?? ''),
  };
}

/** True when a YouTube iframe API message says the video ended (playerState 0). */
export function isEndedMessage(data) {
  let msg = data;
  if (typeof data === 'string') {
    try {
      msg = JSON.parse(data);
    } catch {
      return false;
    }
  }
  if (!msg || typeof msg !== 'object') return false;
  if (msg.event === 'onStateChange') return msg.info === 0;
  if (msg.event === 'infoDelivery') return msg.info?.playerState === 0;
  return false;
}

/** Catalog clips for the picker (never the fallback clip), filtered by kind. */
export function browseList(catalog, filter = 'all') {
  const clips = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_clip_id);
  if (filter === 'normal') return clips.filter((c) => c.kind === 'normal');
  if (filter === 'safety') return clips.filter((c) => c.kind === 'uyari' || c.kind === 'guvenlik');
  return clips;
}

/** View model for a clip the user picked from the catalog: no routing decision was made. */
export function browseView(clipId, catalog) {
  const byId = new Map(catalog.clips.map((c) => [c.clip_id, c]));
  const clip = byId.get(clipId) ?? byId.get(catalog.fallback_clip_id);
  return {
    clip,
    next: clip.then_clip_id ? byId.get(clip.then_clip_id) ?? null : null,
    isFallback: false,
    isWarning: clip.kind === 'uyari',
    layer: 'katalogdan seçim',
    latency: '-',
    confidence: '-',
    reason: 'Bu klibi katalogdan sen seçtin.',
  };
}

