// Python (src/router.py) ve JS (web/router.js) Aşama 1'in aynı kararı verdiğini, LLM isteminin ve
// JSON şemasının iki tarafta birebir aynı olduğunu doğrular.   Çalıştır: node tests/parity.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRouter } from "../web/router.js";
import { buildMessages, schema } from "../web/llm.js";

const root = new URL("../", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const catalog = read("catalog.json");
const router = createRouter(catalog);

const queries = [
  ...read("tests/golden_eval.json").map((c) => c.query),
  ...read("tests/holdout_eval.json").map((c) => c.query),
  "ben de reset attım", "01 83 03 01 31", "018302c0f1", "a".repeat(501), "ÇÖĞÜŞİ ıı", "  ",
];
const py = JSON.parse(execFileSync("python3", ["src/router.py", "--batch"], { cwd: root, input: JSON.stringify(queries) }));

let bad = 0;
for (const [i, q] of queries.entries()) {
  const js = await router.route(q);
  if (js.clip_id !== py[i].clip_id || js.layer !== py[i].layer || js.reason !== py[i].reason) {
    bad++;
    console.error(`FARK: ${JSON.stringify(q.slice(0, 50))}\n  py: ${py[i].clip_id}/${py[i].layer} ${py[i].reason}\n  js: ${js.clip_id}/${js.layer} ${js.reason}`);
  }
  if (Object.keys(js).sort().join() !== Object.keys(py[i]).sort().join()) {
    bad++;
    console.error(`SÖZLEŞME ALANLARI FARKLI: ${Object.keys(js)} / ${Object.keys(py[i])}`);
  }
}

const pyPrompt = JSON.parse(execFileSync("python3", ["src/router.py", "--prompt"], { cwd: root }));
const jsPrompt = { messages: buildMessages("ÖRNEK soru 01 83", router.menu), schema: schema(router.menu) };
if (JSON.stringify(pyPrompt) !== JSON.stringify(jsPrompt)) {
  bad++;
  console.error("LLM istemi / şeması Python ve JS'te farklı");
}

if (bad) {
  console.error(`${bad} fark bulundu.`);
  process.exit(1);
}
console.log(`${queries.length}/${queries.length} soruda JS ve Python aynı kararı verdi; LLM istemi ve şeması birebir aynı.`);
