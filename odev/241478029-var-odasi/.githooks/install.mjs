// Bir kez çalıştırın: npm run hooks
// Git'in pre-commit kancasını bu klasördeki .githooks/ dizinine yönlendirir.
import { execSync } from 'node:child_process';

const prefix = execSync('git rev-parse --show-prefix').toString().trim();
const hooksPath = `${prefix}.githooks`;
execSync(`git config core.hooksPath "${hooksPath}"`);
console.log(`core.hooksPath = ${hooksPath} (her commit öncesi npm test çalışacak)`);
