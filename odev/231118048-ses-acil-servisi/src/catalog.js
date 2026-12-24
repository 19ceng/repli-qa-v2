import { readFileSync } from "node:fs";

export const catalog = JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
export const FALLBACK_ID = catalog.fallback_id;
export const byId = new Map(catalog.clips.map((c) => [c.clip_id, c]));
