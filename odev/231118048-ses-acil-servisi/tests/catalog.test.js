import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { byId, catalog, FALLBACK_ID } from "../src/catalog.js";

const oku = (ad) => JSON.parse(readFileSync(new URL(ad, import.meta.url), "utf8"));

test("katalogda en az 20 klip ve bir yedek klip var, kimlikler tekil", () => {
  assert.ok(catalog.clips.length >= 21);
  assert.equal(byId.size, catalog.clips.length);
  assert.ok(byId.has(FALLBACK_ID));
});

test("her klip 10-60 saniye ve orijinal kaynağına bağlı", () => {
  for (const c of catalog.clips) {
    const sure = c.end_s - c.start_s;
    assert.ok(sure >= 10 && sure <= 60, `${c.clip_id}: ${sure} sn`);
    assert.equal(c.source_url, `https://www.youtube.com/watch?v=${c.video_id}&t=${c.start_s}s`);
    assert.ok(c.title && c.transcript && c.channel && c.tags.length, c.clip_id);
  }
});

test("soru setleri yalnızca katalogdaki klipleri bekler ve ödevdeki dağılımı sağlar", () => {
  const golden = oku("golden_eval.json");
  for (const s of [...golden, ...oku("holdout_eval.json")]) assert.ok(byId.has(s.expected_clip), s.id);
  const say = (t) => golden.filter((s) => s.type === t).length;
  assert.ok(golden.length >= 25 && say("normal") >= 12 && say("boundary") >= 5 && say("adversarial") >= 5 && say("variant") >= 3);
});
