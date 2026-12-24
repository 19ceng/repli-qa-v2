import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
export const CATALOG_IDS = new Set([...catalog.clips.map((c) => c.clip_id), catalog.fallback.clip_id]);
