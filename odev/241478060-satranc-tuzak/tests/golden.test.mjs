// Altın setin şekli: AGENTS.md §3 ve ödev 9 dağılımı (≥25; 12+ normal, 5+ sınır, 5+ saldırı/alan dışı, 3+ varyant).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const golden = read("./golden_eval.json");
const ids = new Set(read("../catalog.json").clips.map((c) => c.clip_id));

test("en az 25 soru ve tür dağılımı tutuyor", () => {
  const n = (t) => golden.filter((g) => g.type === t).length;
  assert.ok(golden.length >= 25, `${golden.length} soru`);
  assert.ok(n("normal") >= 12 && n("boundary") >= 5 && n("attack") >= 5 && n("variant") >= 3);
});

test("beklenen her klip katalogda var, saldırılar fallback bekler, varyantlar bir normal soruya bağlı", () => {
  const byId = Object.fromEntries(golden.map((g) => [g.id, g]));
  assert.equal(Object.keys(byId).length, golden.length, "tekrarlı id");
  for (const g of golden) {
    for (const id of g.accept || [g.expected_clip]) assert.ok(ids.has(id), `${g.id}: ${id}`);
    if (g.type === "attack") assert.equal(g.expected_clip, "FALLBACK_01", g.id);
    if (g.type === "variant") assert.equal(byId[g.variant_of]?.expected_clip, g.expected_clip, g.id);
  }
});
