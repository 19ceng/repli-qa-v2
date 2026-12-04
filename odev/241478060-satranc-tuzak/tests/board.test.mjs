// Yan tahta: tools/traps.json → src/catalog.js (chess.js ile doğrulanmış hamleler). v1 router.test.mjs'ten taşındı.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const BOARD = require("../src/catalog.js");

test("her tahta klibinin kategorisi tanımlı, hamle numarası kendi pozisyonundan başlar", () => {
  const cats = new Set(Object.keys(BOARD.category_keywords).concat("fallback"));
  for (const c of BOARD.clips) {
    assert.ok(cats.has(c.category), c.id);
    if (!c.moves.length) continue;
    const blackFirst = c.start_fen.split(" ")[1] === "b";
    assert.match(c.moves[0].label, blackFirst ? /^\d+… $/ : /^\d+\. $/, c.id);
  }
});

test("her mat kalıbı matla biter", () => {
  const kalip = BOARD.clips.filter((c) => c.category === "temel-matlar");
  assert.ok(kalip.length >= 10);
  assert.ok(kalip.every((c) => c.moves.at(-1).san.endsWith("#")));
});
