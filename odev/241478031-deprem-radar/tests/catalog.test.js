import test from "node:test";
import assert from "node:assert/strict";
import { loadCatalog, getFallbackId } from "../src/catalog.js";

test("catalog.json en az 20 klip ve 1 fallback klibi icermeli", () => {
  const cat = loadCatalog();
  assert.ok(Array.isArray(cat.clips));
  const fallbackId = getFallbackId();
  const nonFallback = cat.clips.filter((c) => c.clip_id !== fallbackId);
  assert.ok(nonFallback.length >= 20, `En az 20 klip gerekli, bulunan: ${nonFallback.length}`);
  assert.ok(cat.clips.some((c) => c.clip_id === fallbackId), "Fallback klibi eksik");
});

test("her klip 10-60 sn araliginda olmali ve zorunlu alanlari tasimali", () => {
  const cat = loadCatalog();
  const seen = new Set();
  for (const c of cat.clips) {
    assert.ok(c.clip_id && !seen.has(c.clip_id), `Tekrarli veya bos clip_id: ${c.clip_id}`);
    seen.add(c.clip_id);
    assert.match(c.source_url, /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
    assert.equal(typeof c.start_s, "number");
    assert.equal(typeof c.end_s, "number");
    const dur = c.end_s - c.start_s;
    assert.ok(dur >= 10 && dur <= 60, `${c.clip_id} suresi 10-60s disinda: ${dur}s`);
    assert.ok(typeof c.title === "string" && c.title.length >= 5);
    assert.ok(typeof c.transcript === "string" && c.transcript.length >= 20);
    assert.ok(Array.isArray(c.tags) && c.tags.length >= 2);
  }
});
