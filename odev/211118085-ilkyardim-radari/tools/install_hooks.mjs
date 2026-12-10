// npm run hooks → core.hooksPath'i bu klasörün .githooks dizinine ayarlar (Windows/macOS/Linux).
import { execFileSync } from 'node:child_process';
const prefix = execFileSync('git', ['rev-parse', '--show-prefix'], { encoding: 'utf8' }).trim();
const path = `${prefix}.githooks`;
execFileSync('git', ['config', 'core.hooksPath', path]);
console.log(`✔ core.hooksPath = ${path} — artık her commit öncesi npm test koşar.`);
