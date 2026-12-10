import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
export const clips = data.clips;
export const fallbackClipId = data.fallback_clip_id;
export const categories = ['calm', 'focus', 'joy', 'romantic', 'sad', 'hope'];
export const clipById = new Map(clips.map(clip => [clip.clip_id, clip]));
