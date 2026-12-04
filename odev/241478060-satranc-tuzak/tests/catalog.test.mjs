// catalog.json'un şekli: SPEC §2 damıtma kuralı ve §5 eşikleri.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const catalog = read("../catalog.json");
const boardIds = new Set(read("../tools/traps.json").traps.map((t) => t.id));
const clips = catalog.clips;
const REQUIRED = ["clip_id", "source_url", "video_id", "start_s", "end_s", "title", "transcript", "tags", "category", "channel", "lang"];

test("en az 20 klip + FALLBACK_01, clip_id'ler benzersiz", () => {
  const ids = clips.map((c) => c.clip_id);
  assert.equal(new Set(ids).size, ids.length, "tekrarlı clip_id");
  assert.ok(ids.includes("FALLBACK_01"), "FALLBACK_01 yok");
  assert.ok(ids.filter((id) => id !== "FALLBACK_01").length >= 20, `yalnızca ${ids.length - 1} klip`);
});

test("her klipte zorunlu alanlar dolu", () => {
  for (const c of clips) {
    for (const k of REQUIRED) assert.ok(c[k] !== undefined && c[k] !== "", `${c.clip_id}: ${k} eksik`);
    assert.match(c.clip_id, /^[A-Z0-9_]+$/, c.clip_id);
    assert.ok(Array.isArray(c.tags), `${c.clip_id}: tags dizi değil`);
    if (c.clip_id !== "FALLBACK_01") assert.ok(c.tags.length >= 2, `${c.clip_id}: en az 2 etiket`);
    assert.ok(["tr", "en"].includes(c.lang), `${c.clip_id}: lang ${c.lang}`);
    assert.ok(c.transcript.split(/\s+/).length >= 15, `${c.clip_id}: transkript çok kısa`);
  }
});

test("her klip 10–60 saniye ve orijinal YouTube linki aralığı gösteriyor", () => {
  for (const c of clips) {
    const d = c.end_s - c.start_s;
    assert.ok(Number.isInteger(c.start_s) && Number.isInteger(c.end_s), `${c.clip_id}: saniyeler tam sayı değil`);
    assert.ok(d >= 10 && d <= 60, `${c.clip_id}: ${d} sn`);
    assert.match(c.video_id, /^[\w-]{11}$/, `${c.clip_id}: video_id`);
    assert.equal(c.source_url, `https://www.youtube.com/watch?v=${c.video_id}&t=${c.start_s}s`, `${c.clip_id}: source_url`);
  }
});

test("board_id varsa tools/traps.json içinde gerçekten var", () => {
  for (const c of clips) if (c.board_id !== undefined) assert.ok(boardIds.has(c.board_id), `${c.clip_id}: board_id ${c.board_id} yok`);
});

test("category_keywords yalnızca katalogdaki kategorilere ait", () => {
  const cats = new Set(clips.map((c) => c.category));
  for (const k of Object.keys(catalog.category_keywords || {})) assert.ok(cats.has(k), `kullanılmayan kategori: ${k}`);
});
