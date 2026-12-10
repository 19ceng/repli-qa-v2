// catalog.json sözleşmesi: damıtılmış katalog kurallarına uyuyor mu?
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
const REQUIRED = ["clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags"];

test("katalogda en az 20 klip + fallback klibi var", () => {
  const answers = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_clip_id);
  assert.ok(answers.length >= 20, `yalnızca ${answers.length} klip`);
  assert.ok(catalog.clips.some((c) => c.clip_id === catalog.fallback_clip_id), "fallback klibi yok");
});

test("her klipte zorunlu alanlar var ve clip_id'ler benzersiz", () => {
  const seen = new Set();
  for (const c of catalog.clips) {
    for (const k of REQUIRED) assert.ok(c[k] !== undefined && c[k] !== "", `${c.clip_id}: ${k} eksik`);
    assert.ok(!seen.has(c.clip_id), `tekrarlanan id ${c.clip_id}`);
    seen.add(c.clip_id);
    assert.ok(Array.isArray(c.tags) && c.tags.length > 0, `${c.clip_id}: tags boş`);
  }
});

test("her klip 10–60 saniye arasında", () => {
  for (const c of catalog.clips) {
    const d = c.end_s - c.start_s;
    assert.ok(Number.isInteger(c.start_s) && Number.isInteger(c.end_s), `${c.clip_id}: tamsayı değil`);
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: süre ${d} sn`);
  }
});

test("source_url orijinal YouTube linki ve video_id ile tutarlı", () => {
  for (const c of catalog.clips) {
    assert.match(c.source_url, /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/, c.clip_id);
    assert.equal(c.source_url.slice(-11), c.video_id, `${c.clip_id}: video_id uyuşmuyor`);
  }
});
