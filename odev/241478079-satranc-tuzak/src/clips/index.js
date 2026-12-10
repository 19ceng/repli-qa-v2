import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = path.resolve(__dirname, "..", "..", "catalog.json");

let cachedCatalog = null;

/**
 * Kök dizindeki catalog.json dosyasını yükler ve önbelleğe alır.
 * @returns {object}
 */
export function loadCatalog() {
  if (!cachedCatalog) {
    const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
    cachedCatalog = JSON.parse(raw);
  }
  return cachedCatalog;
}

/**
 * Verilen clip_id değerine karşılık gelen klip kaydını döndürür.
 * @param {string} clipId
 * @returns {object | null}
 */
export function getClipById(clipId) {
  const catalog = loadCatalog();
  return catalog.clips.find((c) => c.clip_id === clipId) || null;
}

/**
 * Katalogdaki geçerli clip_id kümesini döndürür.
 * @returns {Set<string>}
 */
export function getCatalogClipIds() {
  const catalog = loadCatalog();
  return new Set(catalog.clips.map((c) => c.clip_id));
}

/**
 * clip_id -> category eşlemesini döndürür.
 * @returns {Map<string, string>}
 */
export function getClipCategoryMap() {
  const catalog = loadCatalog();
  return new Map(catalog.clips.map((c) => [c.clip_id, c.category]));
}
