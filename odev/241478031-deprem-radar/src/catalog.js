import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_PATH = path.resolve(__dirname, "..", "catalog.json");

let _cached = null;

export function loadCatalog() {
  if (!_cached) {
    _cached = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf-8"));
  }
  return _cached;
}

export function getClipMap() {
  const map = new Map();
  for (const clip of loadCatalog().clips) {
    map.set(clip.clip_id, clip);
  }
  return map;
}

export function getFallbackId() {
  return loadCatalog().fallback_clip_id || "FALLBACK_00";
}

export function getValidClipIds() {
  return loadCatalog().clips.map((c) => c.clip_id);
}

export function isValidClipId(clipId) {
  return typeof clipId === "string" && getClipMap().has(clipId);
}
