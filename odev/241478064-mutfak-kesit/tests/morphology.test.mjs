// TDD turu 2: Türkçe ünsüz yumuşaması (k→ğ, p→b, t→d, ç→c) etiket eşleşmesini bozmamalı.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stage1, normalize } from "../src/router.mjs";

test("ünsüz yumuşaması: sarımsağı → sarımsak, bifteği → biftek", () => {
  assert.equal(stage1(normalize("sarımsağı nasıl ezerim"))?.[0], "SARIMSAK_EZME");
  assert.equal(stage1(normalize("bifteği nasıl pişiririm"))?.[0], "BIFTEK_PISIRME");
});
