import catalog from '../catalog.json' with { type: 'json' };

const ids = new Set(catalog.map(({ clip_id }) => clip_id));
const youtube = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;
if (catalog.length < 21 || ids.size !== catalog.length || !ids.has('FALLBACK') || !catalog.every(clip =>
  /^[A-Z0-9_]+$/.test(clip.clip_id)
  && Number.isInteger(clip.start_s) && Number.isInteger(clip.end_s) && clip.start_s >= 0
  && clip.end_s - clip.start_s >= 10 && clip.end_s - clip.start_s <= 60
  && typeof clip.title === 'string' && clip.title.length > 0
  && typeof clip.transcript === 'string' && Array.isArray(clip.tags)
  && (clip.clip_id === 'FALLBACK' ? clip.source_url === '/media/fallback.webm' : youtube.test(clip.source_url)))) {
  throw new Error('Klip kataloğu geçersiz.');
}

export const clips = catalog;
