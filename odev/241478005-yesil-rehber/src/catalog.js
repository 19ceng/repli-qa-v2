import catalog from '../catalog.json' with { type: 'json' };

const fields = ['clip_id', 'source_url', 'start_s', 'end_s', 'title', 'transcript', 'tags'];
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

export function validateCatalog(clips) {
  if (!Array.isArray(clips)) throw new Error('Katalog bir dizi olmalı.');
  const ids = new Set();
  const segments = new Set();
  for (const clip of clips) {
    if (!clip || Object.keys(clip).length !== fields.length || !fields.every((field) => Object.hasOwn(clip, field))) {
      throw new Error('Katalog alanları geçersiz.');
    }
    const { clip_id, source_url, start_s, end_s, title, transcript, tags } = clip;
    if (!hasText(clip_id) || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(clip_id) || ids.has(clip_id)
        || !hasText(title) || !hasText(transcript) || !Array.isArray(tags) || !tags.length || !tags.every(hasText)) {
      throw new Error(`Geçersiz klip: ${clip_id}`);
    }
    const duration = end_s - start_s;
    if (!Number.isSafeInteger(start_s) || !Number.isSafeInteger(end_s) || start_s < 0 || duration < 10 || duration > 60) {
      throw new Error(`Geçersiz klip aralığı: ${clip_id}`);
    }
    const url = hasText(source_url) ? URL.parse(source_url) : null;
    if (clip_id === 'fallback' ? source_url !== 'media/fallback.mp4'
      : !url || url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(`Geçersiz video adresi: ${clip_id}`);
    }
    const segment = JSON.stringify([source_url, start_s, end_s]);
    if (segments.has(segment)) throw new Error(`Tekrarlı klip aralığı: ${clip_id}`);
    segments.add(segment);
    ids.add(clip_id);
  }
  if (!ids.has('fallback')) throw new Error('Fallback klibi gerekli.');
  return clips;
}

export default validateCatalog(catalog);
