// Katalog tek doğru kaynaktır: oynatılacak her şey buradan clip_id ile okunur.
import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
export const FALLBACK = catalog.fallback_clip;
export const byId = new Map(catalog.clips.map((c) => [c.clip_id, c]));
export const contentClips = catalog.clips.filter((c) => c.clip_id !== FALLBACK);
