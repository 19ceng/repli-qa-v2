// Regresyon kapısı (commit-msg kancası): her commit'ten önce TÜM test takımı koşar.
// - Takım yeşilse commit geçer.
// - "test(kırmızı)" ile başlayan TDD commit'lerinde yalnızca BU commit'te yeni eklenen test dosyalarındaki
//   testlerin kırmızı olmasına izin verilir; eski testlerden biri bile kırmızıysa commit reddedilir.
import { execSync, spawnSync } from "node:child_process";
import { readFileSync, existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const msgFile = process.argv[2];
const msg = msgFile && existsSync(msgFile) ? readFileSync(msgFile, "utf8") : "";
const isRed = /^test\(kırmızı\)/.test(msg.trim());
const out = resolve(".vitest-result.json");
spawnSync("npx", ["vitest", "run", "--reporter=json", `--outputFile=${out}`], { stdio: "ignore", shell: process.platform === "win32" });
if (!existsSync(out)) { console.error("✗ Test takımı çalıştırılamadı; commit durduruldu."); process.exit(1); }
const r = JSON.parse(readFileSync(out, "utf8")); rmSync(out);
const failedFiles = r.testResults.filter((f) => f.status !== "passed").map((f) => f.name.replace(/\\/g, "/"));
if (failedFiles.length === 0) { console.log(`✓ Regresyon: ${r.numPassedTests}/${r.numTotalTests} test yeşil.`); process.exit(0); }
if (!isRed) {
  console.error(`✗ Kırmızı test varken commit yok (${r.numFailedTests} kırmızı):\n  ${failedFiles.join("\n  ")}`);
  process.exit(1);
}
const added = execSync("git diff --cached --name-only --diff-filter=A", { encoding: "utf8" }).split("\n").filter(Boolean);
const old = failedFiles.filter((f) => !added.some((a) => f.endsWith(a)));
if (old.length) { console.error(`✗ TDD kırmızı commit'i ama ESKİ testler de kırmızı (regresyon):\n  ${old.join("\n  ")}`); process.exit(1); }
console.log(`✓ TDD kırmızı adım: yalnızca yeni test dosyası kırmızı (${r.numFailedTests} test); eski ${r.numPassedTests} test yeşil.`);
